// How a recording sounds: pace, pauses, pitch movement and how sentences end.
// Works from the audio alone, on this device. It never judges accent, or how high or low a voice is.
import { RATE, findPauses } from "./audio.js";

const HOP = 160; // 10 ms at 16,000 samples a second
const median = (a) => at(a, 0.5);
const at = (a, q) => { const s = Float64Array.from(a).sort(); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : NaN; };

// Loudness every 10 ms, in decibels.
function levels(x) {
  const n = Math.max(0, Math.floor((x.length - 400) / HOP)), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = i * HOP, end = j + 400; j < end; j++) sum += x[j] * x[j];
    out[i] = 10 * Math.log10(sum / 400 + 1e-10);
  }
  return out;
}

// Voice pitch every 10 ms (YIN method), 0 where there is no clear voice.
// The sound is halved to 8,000 samples a second first, which is plenty for pitch.
export function pitchTrack(x, wanted, low = 60, high = 500) {
  const h = new Float32Array(x.length >> 1);
  for (let i = 1; i < h.length - 1; i++) h[i] = (x[2 * i - 1] + 2 * x[2 * i] + x[2 * i + 1]) / 4;
  const step = HOP / 2, size = 200, from = Math.floor(RATE / 2 / high), to = Math.ceil(RATE / 2 / low);
  const n = Math.max(0, Math.floor((h.length - size - to - 2) / step)), out = new Float32Array(n), d = new Float32Array(to + 2);
  for (let f = 0; f < n; f++) {
    if (wanted && !wanted[f]) continue;
    const o = f * step;
    let run = 0, best = 0;
    for (let lag = 1; lag <= to + 1; lag++) {
      let sum = 0;
      for (let j = o, end = o + size; j < end; j++) { const v = h[j] - h[j + lag]; sum += v * v; }
      run += sum;
      d[lag] = run ? (sum * lag) / run : 1;
    }
    for (let lag = from; lag <= to; lag++) if (d[lag] < 0.2 && d[lag] <= d[lag + 1] && d[lag] <= d[lag - 1]) { best = lag; break; }
    if (!best) continue;
    const a = d[best - 1], b = d[best], c = d[best + 1], bend = a - 2 * b + c;
    out[f] = RATE / 2 / (best + (bend > 0 ? (a - c) / (2 * bend) : 0));
  }
  return out;
}

// Keeps steady stretches of pitch and drops jumps, which are usually tracking mistakes.
function clean(p) {
  const voiced = p.filter((v) => v > 0);
  if (!voiced.length) return p;
  const low = at(voiced, 0.25) * 0.65, high = at(voiced, 0.75) * 1.9, out = new Float32Array(p.length);
  for (let i = 0; i < p.length; ) {
    let j = i;
    while (j < p.length && p[j] > low && p[j] < high && (j === i || Math.abs(Math.log2(p[j] / p[j - 1])) < 0.12)) j++;
    if (j - i >= 5) out.set(p.subarray(i, j), i);
    i = Math.max(j, i + 1);
  }
  return out;
}

export function features(x) {
  const { speech, faint } = findPauses(x, 0.35), db = levels(x), wanted = new Uint8Array(db.length);
  for (const s of speech) wanted.fill(1, Math.floor(s.start * 100), Math.ceil(s.end * 100));
  const pitch = clean(pitchTrack(x, wanted)), voiced = pitch.filter((v) => v > 0);
  const mid = median(voiced), semis = Array.from(voiced, (v) => 12 * Math.log2(v / mid));
  // Each phrase of 1.5 seconds or more: how much quieter is its last half second than the rest of it?
  const phrases = speech.filter((s) => s.end - s.start >= 1.5).map(({ start, end }) => {
    const cut = Math.round((end - 0.5) * 100), body = at(db.subarray(Math.round(start * 100), cut), 0.85);
    return { start, end, drop: body - at(db.subarray(cut, Math.round(end * 100)), 0.85) };
  });
  return { speech, faint, phrases, mid, spread: at(semis, 0.9) - at(semis, 0.1), voiced: voiced.length / 100, pitch };
}
