// How a recording sounds: pace, pitch movement and how sentences end.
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

// Which way the voice goes at the end of a phrase, in semitones: below zero falls, above zero rises.
// Compares the last 80 ms of voice with the highest or lowest point of the 400 ms before it. Null when too little of the end is voiced.
export function endingMove(pitch, end) {
  const last = [];
  for (let i = Math.min(pitch.length, Math.round(end * 100) + 5) - 1; i > end * 100 - 70 && i >= 0 && last.length < 45; i--) if (pitch[i]) last.unshift(pitch[i]);
  if (last.length < 15) return null;
  const tail = median(last.slice(-8)), before = last.slice(0, -8), up = 12 * Math.log2(tail / at(before, 0.1)), down = 12 * Math.log2(tail / at(before, 0.9));
  return up > -down ? up : down;
}

/* ---------- Readings ----------
   The limits come from 84 real recordings: TED talks, work meetings and audiobook readers.
   - Pitch movement: the range that holds the middle 80% of the voice, in semitones. The flattest natural clip was 4.4.
   - Endings: normal sentences fall 1 to 4 dB in the last half second. More than 7 dB is a clear fade.
   - Pace across 18 whole TED talks was 139 to 219 words a minute.
   Left out because the readings were wrong too often: longest stretch without a pause (room echo hides short pauses),
   and overall loudness (the browser evens it out while recording). */
const FADE = 7, FLAT = 4.5, LIVELY = 8;
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const lastWords = (line) => line && line.text.trim().split(/\s+/).slice(-5).join(" ");

// The tone of a recording in a few words and one sentence of evidence, or null when there is too little voice to say.
// Tested on speech whose endings were bent to a known direction: all 19 rises and all 13 readable falls came out right.
// A voice that falls into a creak can't be read, so unreadable endings are never counted as rising.
const RISE = 2, FALL = -2, some = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
function toneOf(f, lines) {
  const talking = f.speech.reduce((n, s) => n + s.end - s.start, 0);
  if (f.faint || talking < 6 || f.voiced < 3) return null;
  const whole = (s) => { const l = lines.find((x) => Math.abs(x.end - s.end) < 0.3); return !l || /[.!]["”’)]*$/.test(l.text); };
  const ends = f.speech.filter((s) => s.end - s.start >= 1 && whole(s)).map((s) => endingMove(f.pitch, s.end)), read = ends.filter((m) => m !== null);
  const falls = read.filter((m) => m < FALL).length, rises = read.filter((m) => m > RISE).length;
  const words = lines.flatMap((l) => l.text.split(/\s+/).filter(Boolean)).length, pace = words >= 20 ? (words * 60) / (lines.at(-1).end - lines[0].start) : 0;
  const label = [f.spread < FLAT ? "Flat" : f.spread < LIVELY ? "Conversational" : "Expressive"];
  const text = [f.spread < FLAT ? "Your voice stayed close to one note" : f.spread < LIVELY ? "Your voice moved as it does in ordinary conversation" : "Your voice moved widely between high and low"];
  let ending = "";
  if (read.length >= 3) {
    if (rises / ends.length >= 0.5) { ending = "rising"; label.push("questioning"); text.push(`${rises} of ${some(ends.length, "ending")} went up, which can sound like you are asking`); }
    else if (falls / read.length >= 0.6) { ending = "falling"; label.push("certain"); text.push(`${falls} of ${some(read.length, "clear ending")} came down, which sounds settled`); }
    else { ending = "mixed"; text.push("some endings came down and others stayed level or rose"); }
  }
  if (pace > 190) { label.push("quick"); text.push(`about ${Math.round(pace)} words a minute`); }
  else if (pace && pace < 115) { label.push("unhurried"); text.push(`about ${Math.round(pace)} words a minute`); }
  return { label: label.join(", "), text: `${text.join(", and ").replace(/, and (?=.*, and )/g, ", ")}.`, ending, rises, of: ends.length };
}
export function describeTone(samples, result = null) {
  try { return toneOf(features(samples), result?.lines ?? []); } catch (e) { console.error(e); return null; }
}

// `result` is what listen() returned for the same recording. Without it, pace and quotes are left out.
export function analyzeDelivery(samples, result = null) {
  const none = (reason) => ({ ok: false, reason, measures: [], moments: [], focus: null });
  try {
    if (samples.length < RATE * 20) return none("Delivery feedback needs at least 20 seconds of speech.");
    const f = features(samples), measures = [], concerns = [];
    if (f.faint) return none("The recording is too quiet or too noisy to judge delivery. Move closer to the microphone and try again.");
    const talking = f.speech.reduce((n, s) => n + s.end - s.start, 0);
    if (talking < 15) return none("Delivery feedback needs at least 15 seconds of actual talking.");
    const lines = result?.lines ?? [];

    // How sentences end.
    const faded = f.phrases.filter((p) => p.drop > FADE), share = faded.length / f.phrases.length;
    const moments = faded.map((p) => ({ start: Math.max(p.start, p.end - 4), end: p.end + 0.3, label: clock(p.end),
      text: lastWords(lines.find((l) => Math.abs(l.end - p.end) < 0.3)) ?? "" })).slice(0, 5);
    if (f.phrases.length >= 5) {
      const count = `${faded.length} of ${f.phrases.length} phrases`;
      measures.push({ id: "endings", label: "Phrases that fade at the end", value: `${faded.length} of ${f.phrases.length}`, number: share,
        text: share >= 0.5 ? "Your volume often drops before you finish." : share > 0.2 ? "Some endings get noticeably quieter." : "Few or no clear fades." });
      if (share >= 0.5) concerns.push({ id: "endings", title: "Finish your sentences at full volume",
        text: `In ${count}, your last words were much quieter than the rest. Listeners often lose the point there.`,
        question: "Play one of these back. Did you run out of air, or had you already moved on to the next thought?",
        tryThis: "Say one of these again in your own words. Breathe before you start, and give the last word the same volume as the first." });
    }

    // Pitch movement needs enough voice to be fair.
    if (f.voiced >= 8 && talking >= 25) {
      measures.push({ id: "pitch", label: "Pitch movement", value: f.spread < FLAT ? "Mostly flat" : f.spread < LIVELY ? "Moderate" : "Wide", number: f.spread,
        text: f.spread < FLAT ? "Your voice stays close to one note." : f.spread < LIVELY ? "Your voice rises and falls about as much as in ordinary conversation." : "Your voice moves as much as most TED speakers' voices do." });
      if (f.spread < FLAT) concerns.push({ id: "pitch", title: "Let your voice move",
        text: "Your voice stayed close to one note, so the important words sound the same as the rest.",
        question: "Which single word in your answer mattered most?",
        tryThis: "Say that sentence again and let your voice rise or fall on that word. Leave the others alone." });
    }

    // Statements that end like questions.
    const tone = toneOf(f, lines);
    if (tone?.ending === "rising" && tone.of >= 5) concerns.push({ id: "tone", title: "Let your statements land",
      text: `${tone.rises} of ${tone.of} sentence endings went up. A listener can hear that as asking for permission instead of telling them.`,
      question: "Were you unsure of the point, or only of how it would be received?",
      tryThis: "Say your main point again and let your voice step down on the last word." });

    // Pace, from the words that were recognized.
    const words = lines.flatMap((l) => l.text.split(/\s+/).filter(Boolean)).length;
    if (words >= 40) {
      const pace = Math.round((words * 60) / (lines.at(-1).end - lines[0].start));
      measures.push({ id: "pace", label: "Pace", value: `About ${pace} words per minute`, number: pace,
        text: pace > 220 ? "Faster than every TED speaker we measured." : pace < 110 ? "Slow, often because of long pauses." : "Within a normal range." });
      if (pace > 220) concerns.push({ id: "pace", title: "Slow down where it counts",
        text: `You spoke at about ${pace} words per minute. The TED speakers we measured ranged from 139 to 219.`,
        question: "Which part would a stranger need more time to follow?",
        tryThis: "Say only that part again, and stretch the words themselves instead of adding pauses." });
    }

    const focus = concerns[0] ?? null;
    return { ok: true, reason: "", tone, measures, focus, moments: focus?.id === "endings" ? moments : [] };
  } catch (e) {
    console.error(e);
    return none("Delivery couldn't be measured for this recording.");
  }
}
