// Words: meet a word, explain it, then use it. Missed words come back sooner.
// The list comes from words/words.json, gathered from real sources. Words you catch go first.
import { el, store, today, keep, annotate, recorder, open, step as show, row, btn, field, said, textOf, finishDrill } from "../core/ui.js";
import { log } from "../core/score.js";
import { wordHead, capital, hushWord } from "../core/pronounce.js";

const STEPS = ["Learn", "Define", "Apply"];
const step = (...a) => { hushWord(); show(STEPS, ...a); };
// Every step about one word shows that word, large, and how to say it.
const about = (n, w, title, hint, ...rest) => step(n, title, hint, wordHead(w), ...rest);
const NEW_A_DAY = 5;
export const LEVELS = ["Introduced", "Understood", "Practiced", "Mastered"];

let list;
const load = () => (list ??= fetch(new URL("../words/words.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { list = null; console.warn(e); return []; }));
const cards = () => store.get("cards", {});
const save = (word, change) => store.set("cards", { ...cards(), [word]: { ...cards()[word], ...change } });
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
export const flat = (t) => ` ${t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

// Whether a word was said, in any of its ordinary forms: conceded, analogies, glossed over, cherry-picking.
const forms = (w) => { const e = w.replace(/e$/, ""), i = w.replace(/y$/, "i"); return [w, `${w}s`, `${w}es`, `${w}d`, `${w}ed`, `${w}ing`, `${w}ly`, `${e}ed`, `${e}ing`, `${i}es`, `${i}ed`]; };
export function used(text, word) {
  const heard = flat(text), parts = flat(word).trim().split(" "), first = parts[0], last = parts.at(-1);
  return [...forms(first).map((f) => [f, ...parts.slice(1)]), ...forms(last).map((f) => [...parts.slice(0, -1), f])].some((p) => heard.includes(` ${p.join(" ")} `));
}

// A word that comes out in a talk without a reminder is owned.
export function noticeOwned(text) {
  const got = [];
  for (const [word, c] of Object.entries(cards()))
    if (!c.known && c.level >= 0 && c.level < 3 && used(text, word)) { save(word, { level: 3 }); got.push(word); }
  return got;
}

export async function words() {
  open("Vocabulary");
  const all = await load();
  if (location.hash !== "#words") return;
  const caught = store.get("caught", []);
  // Words taken off the list since they were first met are set aside, because they no longer have a definition to show.
  if (all.length) for (const [w, c] of Object.entries(cards())) if (!c.known && ![...all, ...caught].some((x) => flat(x.word) === flat(w))) save(w, { known: true });
  const have = cards();
  if (!all.length && !caught.length) { step(-1, "The word list couldn't be loaded", "Check your connection, then try again.", row(btn("Try again", words))); return; }
  const info = (w) => ({ ...(all.find((x) => flat(x.word) === flat(w)) ?? {}), ...Object.fromEntries(Object.entries(caught.find((x) => x.word === w) ?? {}).filter(([, v]) => v)), word: w });
  const due = Object.keys(have).filter((w) => !have[w].known && have[w].due <= today());
  const newToday = Object.values(have).filter((c) => c.met === today()).length;
  const fresh = [...caught.map((x) => x.word), ...all.map((x) => x.word)].filter((w, i, a) => !have[w] && a.indexOf(w) === i);
  const queue = [...due, ...fresh.slice(0, Math.max(0, NEW_A_DAY - newToday))];

  const word = el("input", { id: "catch" }), meaning = field({ id: "catchMeaning" });
  const add = btn("Add word", () => {
    const w = word.value.trim();
    if (!w) { word.focus(); return; }
    store.set("caught", [{ word: w, meaning: meaning.value.trim(), usage_source: "Added by you" }, ...caught.filter((x) => flat(x.word) !== flat(w))]);
    words();
  });
  const levels = LEVELS.map((name, i) => `${name} ${Object.values(have).filter((c) => !c.known && c.level === i).length}`).join(", ");
  step(-1, queue.length ? `Review ${queue.length} word${queue.length === 1 ? "" : "s"}` : "No words due today", queue.length ? "Define each one aloud, then use it in a sentence." : "",
    queue.length ? el("p", { className: "ask", textContent: queue.slice(0, 5).map(capital).join(", ") }) : "",
    queue.length ? row(btn("Start", () => meet(queue.map(info), 0))) : all.length ? finishDrill("words") : row(btn("Load the word list again", words)),
    el("p", { className: "note", textContent: levels }),
    el("h2", { textContent: "Add a word" }), el("p", { textContent: "Words you add are placed first in your next session." }),
    el("label", { htmlFor: "catch", textContent: "Word" }), word,
    el("label", { htmlFor: "catchMeaning", textContent: "Definition (optional). Words already in the library are filled in automatically." }), meaning, row(add),
    el("p", {}, el("small", { textContent: "Definitions and origins from Wiktionary via Kaikki.org (CC BY-SA). Conversation examples from the Santa Barbara Corpus of Spoken American English, Du Bois et al. (CC BY-ND 3.0 US). Word frequency from SUBTLEX-US, Brysbaert and New (2009). Pronunciations from the CMU Pronouncing Dictionary and Wiktionary, General American. Word audio is a synthetic voice (Kokoro)." })));
}

// Names the source under the text, with a link when there is one.
function credit(source) {
  const url = source.match(/https?:\/\/\S+/)?.[0], name = source.replace(/,?\s*https?:\/\/\S+/, "").trim() || "Wiktionary, via Kaikki";
  return el("small", {}, url ? el("a", { href: url, target: "_blank", rel: "noopener", textContent: name }) : name);
}

function card(w) {
  const dl = el("dl", { className: "card" });
  const line = (name, text, source) => text && dl.append(el("dt", { textContent: name }), el("dd", {}, text, source ? credit(source) : ""));
  line("Definition", w.meaning || "No definition is available. Look it up and add it under Add a word.", w.meaning && w.meaning_source);
  line("In use", w.usage, w.usage_source);
  line("Origin", w.origin);
  line("Frequency", { everyday: "Common in conversation", sharp: "Less common in conversation", rare: "Rare in conversation" }[w.level]);
  return dl;
}

function meet(queue, i) {
  const w = queue[i];
  if (!w) {
    step(3, "Vocabulary complete", `${queue.length} word${queue.length === 1 ? "" : "s"} reviewed.`, finishDrill("words"));
    return;
  }
  const next = () => meet(queue, i + 1), old = cards()[w.word];
  if (!old) {
    about(0, w, "Read the word and its definition", `Word ${i + 1} of ${queue.length}. Next, you define it from memory.`, card(w), row(
      btn("Continue to definition", () => { save(w.word, { level: 0, gap: 1, met: today(), due: inDays(1) }); explain(); }),
      btn("Already know it", () => { save(w.word, { known: true }); next(); }, true)));
  } else explain();

  function explain() {
    about(1, w, "Define this word aloud", "Use your own terms. The definition is hidden.",
      recorder("Record definition", (r, blob) => {
        keep(`Vocabulary: defining ${w.word}`, blob);
        const text = textOf(r);
        log("Vocabulary, definition", w.word, text);
        about(1, w, "Compare your answer with the definition", "Then choose whether you had it right.", said(text), card(w), row(
          btn("Correct", () => { annotate(blob, { result: "You knew it" }); use(true); }), btn("Needs review", () => { annotate(blob, { result: "Needs review" }); use(false); }, true)));
      }));
  }
  function use(knew) {
    if (knew && cards()[w.word].level < 1) save(w.word, { level: 1 });
    about(2, w, "Say a sentence with this word", "Make it about something from your own life.",
      recorder("Record sentence", (r, blob) => {
        keep(`Vocabulary: using ${w.word}`, blob);
        const text = textOf(r), heard = used(text, w.word);
        log("Vocabulary, sentence", w.word, text);
        const mark = (natural) => {
          annotate(blob, { result: natural ? "Sounded natural to you" : "Sounded forced to you" });
          const c = cards()[w.word], right = knew && natural, gap = right ? Math.round((c.gap || 1) * 2.5) : 1;
          save(w.word, { gap, due: inDays(gap), level: natural ? Math.max(2, c.level) : c.level });
          next();
        };
        about(2, w, "Did it sound natural?", heard ? "The word was recognized in your sentence." : "The word was not recognized, so rely on your own judgment.", said(text), row(
          btn("Natural", () => mark(true)), btn("Forced", () => mark(false), true),
          btn("Record again", () => use(knew), true)));
      }));
  }
}
