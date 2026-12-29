// Which words a voice leans on. Works from the audio and the recognized words, on this device.
// 1. Each word gets a time: its letters are turned into rough sound types, which are fitted to the audio.
// 2. Each word is compared with its neighbours in loudness, pitch and length.
import { RATE } from "./audio.js";

const HOP = 160; // 10 ms
// Rough sound types, from spelling: vowel, voiced consonant, hiss, soft hiss, stop.
const RULES = [[/^(tion|sion|cian)/, "SVN"], [/^(tch|ch|sh)/, "S"], [/^(th|ph|gh)/, "F"], [/^(ck|qu)/, "T"], [/^ng/, "N"], [/^x/, "TS"], [/^(s+|z+|c(?=[eiy])|j)/, "S"], [/^(ll|mm|nn|rr|[lmnrwy])/, "N"], [/^[fvh]+/, "F"], [/^(bb|dd|gg|pp|tt|cc|[bcdgkptq])/, "T"], [/^[aeiouy]+/, "V"]];
export function soundsOf(word) {
  let w = word.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/\d/g, "sevn"), out = "";
  if (w.length > 3) w = w.replace(/([^aeiou])e$/, "$1").replace(/([^aeioutd])ed$/, "$1d");
  while (w) {
    const hit = RULES.find(([r]) => r.test(w));
    if (hit) { out += hit[1]; w = w.replace(hit[0], ""); } else w = w.slice(1);
  }
  return out || "V";
}

// Per sound type: typical level below the loudest speech, typical brightness, their spreads, and length in 10 ms steps.
// Learned from 202 recorded sentences.
const MODEL = { V: [-5.2, -11.2, 4.4, 3.2, 12], N: [-10.8, -17, 5.6, 3, 6.1], S: [-16.8, 2.1, 5.8, 3.8, 8.4], F: [-21, -10.1, 7.1, 7.4, 5.9], T: [-22.7, -11.9, 8.2, 8.3, 6.5], _: [-45, -8, 9, 7, 2] };

// Level and brightness every 10 ms.
export function frames(x) {
  const n = Math.max(0, Math.floor((x.length - 400) / HOP)), level = new Float32Array(n), bright = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let a = 1e-9, b = 1e-9;
    for (let j = i * HOP + 1, end = j + 398; j < end; j++) { a += x[j] * x[j]; const d = x[j] - 0.95 * x[j - 1]; b += d * d; }
    level[i] = 10 * Math.log10(a / 400); bright[i] = 10 * Math.log10(b / a);
  }
  return { level, bright };
}
const quantile = (a, q) => { const s = Float64Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : NaN; };

// Fits the words of one stretch of speech to its audio. Returns [{ word, start, end, parts: [type, from, to] }] in 10 ms steps.
export function fit(words, f, from, to) {
  const top = quantile(f.level.subarray(from, to), 0.95), T = to - from, units = [];
  words.forEach((w, i) => { units.push(["_", -1]); for (const s of soundsOf(w)) units.push([s, i]); });
  units.push(["_", -1]);
  const U = units.length, spoken = units.filter((u) => u[1] >= 0);
  if (T < spoken.length * 2) return null;
  const pace = Math.min(2, Math.max(0.5, T / spoken.reduce((n, [s]) => n + MODEL[s][4], 0)));
  const cost = {}; // running cost of each type up to each step
  for (const s in MODEL) {
    const [l, b, sl, sb] = MODEL[s], c = (cost[s] = new Float64Array(T + 1));
    for (let t = 0; t < T; t++) c[t + 1] = c[t] + 0.5 * (((f.level[from + t] - top - l) / sl) ** 2 + ((f.bright[from + t] - b) / sb) ** 2) + Math.log(sl * sb) - 3;
  }
  const LONG = 60;
  let best = new Float64Array(T + 1).fill(Infinity); best[0] = 0;
  const back = [];
  for (let u = 0; u < U; u++) {
    const [s] = units[u], c = cost[s], next = new Float64Array(T + 1).fill(Infinity), b = new Int16Array(T + 1), want = MODEL[s][4] * pace, blank = s === "_";
    for (let t = blank ? 0 : 2; t <= T; t++) for (let d = blank ? 0 : 2; d <= LONG && d <= t; d++) {
      if (best[t - d] === Infinity) continue;
      const v = best[t - d] + c[t] - c[t - d] + (blank ? (d ? 3 : 0) : 2.5 * Math.log(d / want) ** 2);
      if (v < next[t]) { next[t] = v; b[t] = d; }
    }
    best = next; back.push(b);
  }
  if (best[T] === Infinity) return null;
  const out = words.map((word) => ({ word, parts: [] }));
  for (let u = U - 1, t = T; u >= 0; u--) { const d = back[u][t]; if (units[u][1] >= 0) out[units[u][1]].parts.unshift([units[u][0], from + t - d, from + t]); t -= d; }
  for (const o of out) { o.start = o.parts[0][1]; o.end = o.parts.at(-1)[2]; }
  return out;
}

/* How much a word stands out, from its pitch, length and the pause after it, against the two words on each side.
   Tested on 202 sentences recorded by actors who were told which words to stress (StressPresso), each actor scored by weights learned from the others:
   the strongest word was the right one 75% of the time (16% by chance), and one of the two strongest was right 87% of the time.
   Loudness was tried and added nothing. Everyday speech is less marked than acting, so treat this as a good guess. */
function strengths(words, pitch, mid) {
  const m = words.map((o) => {
    const p = Array.from(pitch.subarray(Math.max(0, o.start), o.end)).filter((v) => v > 0).map((v) => 12 * Math.log2(v / mid)), ok = p.length > 3;
    const got = o.parts.reduce((n, [, a, b]) => n + b - a, 0), want = o.parts.reduce((n, [s]) => n + MODEL[s][4], 0);
    return { high: ok ? quantile(p, 0.9) : null, low: ok ? quantile(p, 0.1) : null, long: Math.log(got / want) };
  });
  const fill = (k) => { const have = m.map((x) => x[k]).filter((v) => v !== null), base = (have.length ? quantile(have, 0.5) : 0) - 2; return m.map((x) => x[k] ?? base); };
  const high = fill("high"), low = fill("low"), usual = quantile(m.map((x) => x.long), 0.5);
  return m.map((x, i) => {
    const near = high.filter((_, j) => j !== i && Math.abs(j - i) <= 2), around = near.length ? near.reduce((a, b) => a + b, 0) / near.length : high[i];
    const gap = i + 1 < words.length ? Math.min(30, words[i + 1].start - words[i].end) / 30 : 0;
    return 0.87 * (high[i] - around) / 4 + 0.3 * (high[i] - low[i]) / 4 + 2.57 * (x.long - usual) + 0.43 * gap - 0.61 * (i === words.length - 1) - 2.99;
  });
}

const STRONG = -1.2; // at this level 60% of the words marked were meant, and 75% of the meant words were marked
// Every recognized word of a recording, in order: { word, line, start, end, strength, strong }, times in seconds. Words that couldn't be placed have no times.
export function emphasis(samples, lines, pitch, mid) {
  const f = frames(samples);
  return lines.flatMap((l, line) => {
    const words = l.text.split(/\s+/).filter(Boolean), from = Math.max(0, Math.round(l.start * 100) - 3), to = Math.min(f.level.length, Math.round(l.end * 100) + 3);
    const placed = words.length > 1 && to - from > 20 ? fit(words, f, from, to) : null;
    if (!placed) return words.map((word) => ({ word, line, strength: null, strong: false }));
    const s = strengths(placed, pitch, mid);
    return placed.map((o, i) => ({ word: o.word, line, start: o.start / 100, end: o.end / 100, strength: s[i], strong: s[i] > STRONG }));
  });
}
