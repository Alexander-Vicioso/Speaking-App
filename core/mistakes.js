// The mistakes themselves: what went wrong, in the speaker's own words, under fixed names so that the same mistake can be recognized when it returns.
// Claude names the ones in the words. The ones in the voice are measured on this device.
import { el, store, btn, mmss, today, dayName } from "./ui.js";
import { fillersOf } from "./fillers.js";
import { allAnswers } from "./archive.js";

export const RULE = 3; // scores saved with their mistakes. Earlier ones have numbers only.
// name: as a verdict. short: as a pattern. needs: the scored area without which it can't be seen. ask: how Claude recognizes it. absent: something is missing, so there may be nothing to quote.
// go: the exercise that trains it, and why that one. real: what to do in a conversation.
const K = {
  off: { name: "You answered a different question", short: "Answered another question", absent: 1, ask: "the question asked was never answered", go: ["organize", "Structured Response", "It holds you to one question from the first sentence."], real: "Before you answer someone today, repeat their question to yourself." },
  nopoint: { name: "There was no clear point", short: "No clear point", needs: "point", absent: 1, ask: "a listener couldn't say what the claim was", go: ["again", "Refine and Restate", "You find the one sentence inside a long answer, then rebuild around it."], real: "Before you give an opinion today, finish it as one sentence in your head." },
  late: { name: "Your point came late", short: "Point came late", needs: "point", ask: "the claim exists but came after a detour, or a mild one hid the real one. Quote where it finally came", go: ["talk", "Extended Speaking", "You write the point first and have to open with it."], real: "In one conversation today, say your point first and the reasons after." },
  hedge: { name: "You talked yourself out of your own point", short: "Hedged or took it back", needs: "point", ask: "softened, doubted or reversed the claim until it stopped being one", go: ["stretch", "Expand and Condense", "Five words leave no room to hedge."], real: "State one opinion today without softening it, then stop talking." },
  noreason: { name: "You claimed it without saying why", short: "No reason given", needs: "reason", absent: 1, ask: "no reason, or the claim repeated in other words as if it were one", go: ["organize", "Structured Response", "The reason is its own step, right after the point."], real: "Give the reason behind one opinion today before anyone asks for it." },
  vague: { name: "You stayed general", short: "Stayed general", ask: "people, things, stuff or always where a particular case was needed", go: ["talk", "a story in Extended Speaking", "A story forces a place, a person and a moment."], real: "Back up one opinion today with something specific that happened." },
  noexample: { name: "You gave no real example", short: "No real example", needs: "example", absent: 1, ask: "nothing that actually happened was offered", go: ["organize", "Structured Response", "The example is its own step, so it can't be skipped."], real: "Support one opinion today with one thing you saw yourself." },
  unfinished: { name: "You left thoughts unfinished", short: "Unfinished thoughts", ask: "sentences dropped halfway or restarted. Quote the break", go: ["talk", "Extended Speaking, then Finish your sentences", "You see the sentences you dropped and say each one whole."], real: "In one conversation today, finish every sentence you start, even a bad one." },
  jump: { name: "You left your own subject", short: "Left the subject", ask: "moved to something that doesn't serve the point. Quote where it turned", go: ["again", "Refine and Restate", "Half the time means everything off the point has to go."], real: "End one story today as soon as its point is made." },
  repeat: { name: "You repeated yourself instead of adding", short: "Repeated instead of adding", ask: "the same idea said again with nothing new. Quote the repeat", go: ["stretch", "Expand and Condense", "Each round has to add something the last one didn't have."], real: "Make your point once today, then let the other person speak." },
  dodge: { name: "You didn't answer the objection", short: "Dodged the objection", needs: "pushback", ask: "the response went around the objection", go: ["organize", "Structured Response", "Every round ends with an objection to answer."], real: "When someone disagrees today, say their point back before you respond." },
  ending: { name: "You had no ending", short: "No ending", absent: 1, ask: "stopped or trailed off without closing the point. Quote the last words", go: ["talk", "Extended Speaking", "You have to close on the point you opened with."], real: "End one answer today on your point, then stay quiet." },
  stiff: { name: "Your wording got in the way", short: "Stiff or borrowed wording", ask: "a phrase that sounds written, inflated or used wrongly. Never for a likely microphone error", go: ["strong", "Strong Sentences", "Plain sentences by strong speakers, then your own on the same structure."], real: "Explain one thing today the way you would to a close friend." },
  deaf: { name: "You didn't build on what they said", short: "Ignored what they said", needs: "listen", ask: "a reply that would fit anyone, or that skipped what the other person had just given", go: ["real", "Real Situations", "Each turn is judged on how it uses the last one."], real: "Build your next question today from the last thing the person said." },
  list: { name: "You listed events instead of telling them", short: "Listed events", needs: "links", ask: "events joined by and then, or summarized, with no scene", go: ["talk", "a story in Extended Speaking", "It asks where you were standing and what changed."], real: "Tell someone about your day today starting from where you were standing." },
  // Measured, never asked of Claude.
  fillers: { name: "Filler words crowded your answer", short: "Too many filler words", heard: 1, go: ["organize", "Structured Response, then Catch your fillers", "You hear your own fillers, then answer again with silence in their place."], real: "In one conversation today, close your mouth when a filler is coming." },
  broke: { name: "You paused in the middle of thoughts", short: "Paused mid-thought", voice: "pauses", go: ["breath", "Breath and Stamina", "It moves the pause to the end of the idea."], real: "Today, pause only after a finished thought." },
  flat: { name: "Your voice stayed on one note", short: "Flat pitch", voice: "pitch", go: ["pitch", "Pitch Control", "You see your pitch move while you talk."], real: "Lift your voice on one word that matters today." },
  fade: { name: "Your sentence endings faded out", short: "Faded endings", voice: "endings", go: ["breath", "Breath and Stamina", "Shorter ideas leave air for the last word."], real: "Hold your volume through the last word of one sentence today." },
  weight: { name: "Your key words got no weight", short: "Key words not stressed", voice: "stress", go: ["clarity", "Sentence stress in Articulation", "You move the weight from word to word and hear the meaning change."], real: "Pause before one important word today, then lean on it." },
  unclear: { name: "Some words didn't come through", short: "Unclear words", go: ["clarity", "Articulation", "You over-pronounce those words, then read them again at normal speed."], real: "Slow down for the longest word in one sentence today." },
};
export const kind = (id) => K[id];
const fits = (id, parts) => !K[id].needs || parts.includes(K[id].needs);
const asked = (parts) => Object.keys(K).filter((id) => K[id].ask && fits(id, parts));

/* ---------- What Claude is asked, and the check on what comes back ---------- */
export const askFor = (parts) => `
- mistakes: decide these after the scores, and never let them change a score. List up to 3 things that went wrong, the one that cost the listener most first. Only what a listener would really notice: an empty list is right when nothing did. Each has
  kind: one of ${asked(parts).map((id) => `${id} (${K[id].ask})`).join("; ")}. Use each kind once at most.
  quote: 3 to 15 words in a row copied exactly from the speaker, at the moment it went wrong. Use "" only when the problem is that something is missing.
  why: one or two short plain sentences to the speaker as "you": what you did there, then what the listener lost by it. It must be true of this answer only. If it would fit someone else's answer, make it more exact. Be blunt. Don't soften it, praise, or suggest better wording.
- worked: the one moment that did the most for the listener. quote copies it exactly, and why names its effect in one plain sentence. No compliments. Use "" for both when nothing rose above ordinary.`;
export const SHAPE = { mistakes: [{ kind: "one of the kinds", quote: "exact words", why: "what you did, and what it cost" }], worked: { quote: "exact words", why: "its effect" } };

const str = (v) => (typeof v === "string" ? v.trim() : "");
const plain = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Only mistakes that can be shown in the speaker's own words are kept, unless the mistake is that something is missing.
export function readMistakes(r, parts, spoken) {
  const heard = ` ${plain(spoken)} `, real = (q) => { const bits = q.split(/\.{3}|…/).map(plain).filter(Boolean); return bits.length > 0 && bits.every((b) => heard.includes(` ${b} `)); };
  const out = [];
  for (const m of Array.isArray(r?.mistakes) ? r.mistakes : []) {
    const id = str(m?.kind), quote = str(m?.quote), why = str(m?.why);
    if (!K[id]?.ask || !fits(id, parts) || !why || out.some((x) => x.kind === id)) continue;
    if (!real(quote) && !K[id].absent) continue;
    out.push({ kind: id, quote: real(quote) ? quote : "", why: why.slice(0, 320), weight: 3 - out.length });
    if (out.length === 3) break;
  }
  const q = str(r?.worked?.quote), why = str(r?.worked?.why);
  return { mistakes: out, worked: real(q) && why ? { quote: q, why: why.slice(0, 240) } : null };
}

/* ---------- What the recording shows by itself ---------- */
const some = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export function heardMistakes(clips, voice) {
  const out = [], add = (id, why, quote = "", clip, at, bad) => out.push({ kind: id, quote, why, weight: bad ? 2 : 1, ...(clip >= 0 && { clip, at }) });
  const all = clips.flatMap(([r], c) => fillersOf(r).map((f) => ({ ...f, c }))), time = clips.reduce((n, [r]) => n + r.length, 0), rate = all.length / Math.max(time / 60, 1 / 6);
  if (all.length >= 3 && rate >= 5) {
    // The thickest stretch: the line with the most fillers in any twelve words.
    let top = { n: 0 };
    for (const f of all) {
      const words = clips[f.c][0].lines[f.line].text.split(/\s+/).filter(Boolean), n = all.filter((x) => x.c === f.c && x.line === f.line && x.word >= f.word && x.word < f.word + 12).length;
      if (n > top.n) top = { n, f, text: words.slice(Math.max(0, f.word - 1), f.word + 12).join(" ") };
    }
    const names = {};
    for (const f of all) names[f.text] = (names[f.text] ?? 0) + 1;
    const [word, n] = Object.entries(names).sort((a, b) => b[1] - a[1])[0];
    add("fillers", `${some(all.length, "filler word")} in ${mmss(time)}, about one every ${Math.max(1, Math.round(time / all.length))} seconds. “${word[0].toUpperCase()}${word.slice(1)}” was ${n === all.length ? "all of them" : `${n} of them`}.`, top.text, top.f.c, Math.max(0, top.f.at - 2), rate >= 10);
  }
  for (const f of voice?.faults ?? []) add(f.kind, f.why, f.text, clips.findIndex(([, b]) => b === f.blob), f.start, f.bad);
  return out;
}

/* ---------- Patterns across answers ---------- */
export const reviewed = () => store.get("scores", []).filter((s) => s.rule >= RULE);
// Whether an answer could have shown this mistake at all. An answer with no objection can't dodge one.
export const could = (id, s) => (K[id].voice ? K[id].voice in (s.voice ?? {}) : fits(id, Object.keys(s.parts)));
export const made = (id, s) => s.mistakes.some((m) => m.kind === id);
// Mistakes across some answers, the costliest first. Each has its kind, its total weight and every case of it.
export function rank(scores) {
  const by = {};
  for (const s of scores) for (const m of s.mistakes ?? []) { const x = (by[m.kind] ??= { kind: m.kind, weight: 0, cases: [] }); x.weight += m.weight; x.cases.push({ m, s }); }
  const list = Object.values(by);
  for (const x of list) x.cases.sort((a, b) => b.m.weight - a.m.weight || Number(Boolean(b.m.quote)) - Number(Boolean(a.m.quote)));
  return list.sort((a, b) => b.weight - a.weight || b.cases[0].m.weight - a.cases[0].m.weight);
}
// How often it has turned up lately, counting only answers that could have shown it.
export function history(id, all = reviewed()) {
  const able = all.filter((s) => could(id, s)).slice(-6), n = able.filter((s) => made(id, s)).length, first = able.findIndex((s) => made(id, s));
  if (able.length < 2) return "";
  if (n > 1) return n === able.length ? `In ${n === 2 ? "both" : `all ${n}`} of your last answers` : `In ${n} of your last ${able.length} answers`;
  return first === able.length - 1 ? `New: not in the ${able.length - 1 === 1 ? "answer" : `${able.length - 1} answers`} before` : `Once in your last ${able.length} answers`;
}
// The mistake to fix from the last practice day, and what became of it today. On a first day, it comes from that day's first answer.
export function lastFix(all = reviewed()) {
  const now = all.filter((s) => s.date === today()), old = all.filter((s) => s.date < today()), from = old.length ? old.filter((s) => s.date === old.at(-1).date) : now.slice(0, 1), since = old.length ? now : now.slice(1);
  const top = rank(from)[0];
  if (!top || !since.length) return null;
  const able = since.filter((s) => could(top.kind, s)), again = able.filter((s) => made(top.kind, s));
  return { kind: top.kind, when: old.length ? dayName(from[0].date) : "your first answer today", was: top.cases[0].m, able: able.length, again: again.length, now: again[0]?.mistakes.find((m) => m.kind === top.kind) };
}

/* ---------- Showing one ---------- */
let saved, sound;
// The recordings of scored answers, by the moment they were scored. Read once for each visit to a page.
export const loadAnswers = () => (saved = allAnswers().then((list) => new Map(list.map((a) => [a.id, a.clips]))).catch((e) => { console.warn(e); return new Map(); }));
addEventListener("hashchange", () => sound?.pause());
// A button that plays the moment. It stays out of sight if the recording is gone.
export function hear(s, m, label = "Hear it") {
  const b = btn(label, () => {}, true);
  b.hidden = true;
  if (m.clip >= 0) (saved ?? loadAnswers()).then((map) => {
    const blob = map.get(s.at)?.[m.clip];
    if (!blob) return;
    b.hidden = false;
    b.onclick = () => {
      sound?.pause();
      const a = sound = new Audio(URL.createObjectURL(blob)), from = Math.max(0, m.at ?? 0);
      a.ontimeupdate = () => { if (a.currentTime > from + 8) a.pause(); };
      a.onloadedmetadata = () => { a.currentTime = from; a.play().catch(() => {}); };
    };
  });
  return b;
}
export const recordings = async (s) => (await (saved ?? loadAnswers())).get(s.at) ?? [];

// The answer with each mistake marked where it happened.
export function marked(s) {
  const words = [...s.text.matchAll(/\S+/g)].map((x) => x[0]), flat = words.flatMap((w, i) => plain(w).split(" ").filter(Boolean).map((t) => [t, i])), at = new Map();
  s.mistakes.forEach((m, n) => {
    for (const bit of m.quote.split(/\.{3}|…/).map((b) => plain(b).split(" ").filter(Boolean)).filter((b) => b.length)) {
      const i = flat.findIndex((_, k) => bit.every((t, j) => flat[k + j]?.[0] === t));
      if (i >= 0) for (let w = flat[i][1]; w <= flat[i + bit.length - 1][1]; w++) if (!at.has(w)) at.set(w, n);
    }
  });
  const out = el("p", { className: "line marked" });
  for (let i = 0; i < words.length; i++) {
    const n = at.get(i);
    if (n === undefined) { out.append(`${words[i]} `); continue; }
    let j = i;
    while (at.get(j + 1) === n) j++;
    out.append(el("mark", { title: K[s.mistakes[n].kind].name }, words.slice(i, j + 1).join(" "), el("sup", { textContent: n + 1 })), " ");
    i = j;
  }
  return out;
}
export const quoted = (text) => (text ? [el("q", { textContent: text })] : []);
