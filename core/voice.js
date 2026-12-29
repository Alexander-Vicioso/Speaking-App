// Scores the voice itself: pitch movement, where the pauses fall, how sentences end, and which words are stressed.
// Everything is measured from the audio on this device. It never judges accent, how high or low a voice is, or charm.
import { decode } from "./audio.js";
import { features, spreadOf, FADE, FLAT, LIVELY } from "./delivery.js";
import { emphasis } from "./emphasis.js";

const plain = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), wordsOf = (t) => t.split(/\s+/).filter(Boolean);
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
// Reads a score off a line through [measure, score] points.
const along = (points, v) => {
  const i = points.findIndex(([x]) => v <= x);
  if (i <= 0) return points.at(i)[1];
  const [a, b] = [points[i - 1], points[i]];
  return a[1] + ((v - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
};

/* The scale was set on 23 clips: the middle work meeting lands at 5.0 and the middle TED clip at 6.2.
   Nothing here goes above 7.5, because a measurement can show control but not whether a listener was moved. */
const SCALE = {
  pitch: [[3, 3], [4.5, 4.2], [5.5, 5], [7, 6], [9, 7], [12, 7.5]], // semitones covered
  pauses: [[0, 7.3], [0.1, 6.5], [0.25, 5.5], [0.4, 4.8], [0.6, 4], [1, 3]], // share of pauses that break a thought
  endings: [[0, 6.5], [0.1, 6], [0.25, 5], [0.5, 4], [0.8, 3]], // share of phrases that fade
  stress: [[0, 3.5], [0.34, 5], [0.67, 6.5], [1, 7.5]], // share of the key words that stand out
};
// Pitch and pauses are the surest readings, so they count for more.
const WEIGHT = { pitch: 3, pauses: 3, endings: 2, stress: 2 };
export const VOICE_NAMES = { pitch: "Pitch movement", pauses: "Pauses", endings: "Sentence endings", stress: "Emphasis" };

// Measures some recordings that are scored together. `clips` holds [what listen() returned, blob]. Gives { ok: false, reason } when there is too little to go on.
export async function measureVoice(clips) {
  try {
    const all = [];
    for (const [r, blob] of clips) {
      const x = await decode(blob);
      await new Promise((go) => setTimeout(go)); // lets the page draw
      const f = features(x);
      all.push({ r, blob, f, words: f.faint ? [] : emphasis(x, r.lines, f.pitch, f.mid) });
    }
    const good = all.filter((c) => !c.f.faint), sum = (read) => good.reduce((n, c) => n + read(c), 0);
    if (!good.length) return { ok: false, reason: "the recording was too quiet or too noisy. Move closer to the microphone next time" };
    if (sum((c) => c.f.speech.reduce((n, s) => n + s.end - s.start, 0)) < 20 || sum((c) => c.f.voiced) < 8) return { ok: false, reason: "it takes at least 20 seconds of talking to measure" };
    return { ok: true, clips: good };
  } catch (e) {
    console.error(e);
    return { ok: false, reason: "the voice couldn't be measured in this recording" };
  }
}

// Finds the words Claude chose from the transcript, without having heard anything. `keys` holds { quote, word }.
function locate(clips, keys) {
  const found = [], used = new Set();
  for (const k of keys) {
    const quote = wordsOf(k.quote).map(plain).filter(Boolean), word = plain(k.word);
    clips.some((c, n) => {
      const have = c.words.map((w) => plain(w.word)), at = have.findIndex((_, i) => quote.length && quote.every((q, j) => have[i + j] === q));
      const i = at < 0 ? -1 : have.indexOf(word, at);
      if (i < 0 || i >= at + quote.length || c.words[i].strength === null || used.has(`${n} ${i}`)) return false;
      used.add(`${n} ${i}`);
      const part = c.words.slice(at, at + quote.length), most = Math.max(...part.map((w) => w.strength ?? -Infinity)), it = c.words[i];
      found.push({ blob: c.blob, words: part, at: i - at, start: part[0].start, end: part.at(-1).end, word: it.word.replace(/^\W+|\W+$/g, ""), hit: it.strong || (it.strength === most && most > -2.2) });
      return true;
    });
  }
  return found;
}

// Turns the measurements into one score with its evidence.
export function scoreVoice(measured, keys = []) {
  const { clips } = measured, parts = [], list = (k) => clips.flatMap(k);
  const add = (id, share, value, text) => parts.push({ id, name: VOICE_NAMES[id], number: share, score: along(SCALE[id], share), value, text });

  const spread = spreadOf(list((c) => c.f.semis));
  add("pitch", spread, `${spread.toFixed(1)} semitones`, spread < FLAT ? "Your voice stayed close to one note." : spread < LIVELY ? "Your voice moved about as much as in ordinary conversation." : "Your voice moved as much as most TED speakers' voices do.");

  // A pause after any punctuation closes a phrase. One just before a key word is there for effect.
  const targets = locate(clips, keys), pauses = list((c) => c.r.pauses.map((p) => {
    const i = c.r.lines.findLastIndex((l) => l.end <= p.start + 0.05), next = c.r.lines[i + 1];
    if (i < 0 || !next) return null;
    const effect = targets.some((t) => t.blob === c.blob && t.words[t.at].start - next.start < 0.5 && t.words[t.at].start >= next.start - 0.1);
    return { blob: c.blob, broke: !/[.?!,;:—–-]["”’)]*$/.test(c.r.lines[i].text) && !effect, start: Math.max(0, p.start - 2.5), end: p.end + 1.5, label: clock(p.start), text: `${wordsOf(c.r.lines[i].text).slice(-3).join(" ")} … ${wordsOf(next.text).slice(0, 3).join(" ")}` };
  }).filter(Boolean));
  const broke = pauses.filter((p) => p.broke);
  if (pauses.length >= 4) add("pauses", broke.length / pauses.length, `${pauses.length - broke.length} of ${pauses.length} between ideas`, broke.length ? `${broke.length} broke a thought in half.` : "None broke a thought in half.");

  const phrases = list((c) => c.f.phrases.map((p) => ({ ...p, c }))), faded = phrases.filter((p) => p.drop > FADE);
  if (phrases.length >= 5) add("endings", faded.length / phrases.length, `${phrases.length - faded.length} of ${phrases.length} held`, faded.length ? `${faded.length} got much quieter in the last half second.` : "Your last words were as strong as the rest.");

  const hits = targets.filter((t) => t.hit).length;
  if (targets.length >= 3) add("stress", hits / targets.length, `${hits} of ${targets.length} key words`, hits === targets.length ? "You leaned on every word that carried the point." : `${targets.filter((t) => !t.hit).map((t) => `“${t.word}”`).join(", ")} passed without extra weight.`);

  // Each measure that is a real problem, not only the weakest one, for the report.
  const part = (id) => parts.find((p) => p.id === id), faults = [], fault = (kind, bad, why, m) => faults.push({ kind, bad, why, text: m?.text ?? "", blob: m?.blob ?? m?.c?.blob, start: m?.start });
  if (part("pauses")?.number > 0.4 && broke.length >= 3) fault("broke", part("pauses").number > 0.65, `${broke.length} of your ${pauses.length} pauses cut a thought in half, so the listener had to wait for the rest of it.`, broke[0]);
  if (part("pitch").number < FLAT) fault("flat", part("pitch").number < 3.5, `Your pitch covered ${spread.toFixed(1)} semitones. Ordinary meeting talk covers about 5.5, so nothing you said sounded more important than the rest.`);
  if (part("endings")?.number > 0.5 && faded.length >= 3) fault("fade", part("endings").number > 0.75, `${faded.length} of ${phrases.length} phrases got much quieter at the end, which is usually where the point is.`, { ...faded[0], start: Math.max(faded[0].start, faded[0].end - 4), blob: faded[0].c.blob });
  if (part("stress")?.number < 0.34) { const t = targets.find((x) => !x.hit); fault("weight", hits === 0, `${targets.filter((x) => !x.hit).map((x) => `“${x.word}”`).join(", ")} carried the meaning and passed like any other word.`, { text: t.words.map((w) => w.word).join(" "), blob: t.blob, start: t.start }); }

  const score = parts.reduce((n, p) => n + p.score * WEIGHT[p.id], 0) / parts.reduce((n, p) => n + WEIGHT[p.id], 0), weak = parts.reduce((a, b) => (b.score < a.score ? b : a));
  const moments = weak.id === "pauses" ? broke : weak.id === "endings" ? faded.map((p) => ({ blob: p.c.blob, start: Math.max(p.start, p.end - 4), end: p.end + 0.3, label: clock(p.end), text: `… ${wordsOf(p.c.r.lines.findLast((l) => l.start <= p.end - 0.1)?.text ?? "").slice(-5).join(" ")}` })) : [];
  const advice = ADVICE[weak.id], fine = weak.score >= 6;
  return { score, parts, faults, weak, targets, moments: moments.slice(0, 4), question: advice.question, why: fine ? `Nothing in your delivery was weak. ${weak.name} has the most room to grow.` : advice.why };
}

const ADVICE = {
  pitch: { why: "Your pitch moved the least, so your important words sound like the rest.", question: "Which single word in your answer mattered most, and would a listener know it from your voice?" },
  pauses: { why: "Your pauses often landed in the middle of a thought.", question: "Play one of these. Were you out of breath, or still deciding what came next?" },
  endings: { why: "Your last words often got quieter than the rest of the sentence.", question: "Play one of these. Did you run out of air, or had you already moved on to the next thought?" },
  stress: { why: "Some of the words that carry your point passed without extra weight.", question: "Which one word in that sentence would you want a listener to remember?" },
};
