// Words: meet a word, explain it, then use it. Missed words come back sooner.
// The list comes from words/words.json, gathered from real sources. Words you catch go first.
import { el, store, today, keep, recorder, open, step as show, row, btn, said, textOf, finishDrill } from "../core/ui.js";
import { log } from "../core/score.js";

const STEPS = ["Meet", "Explain", "Use"];
const step = (...a) => show(STEPS, ...a);
const NEW_A_DAY = 5;
export const LEVELS = ["Met", "Know", "Used", "Owned"];

let list;
const load = () => (list ??= fetch(new URL("../words/words.json", import.meta.url)).then((r) => (r.ok ? r.json() : [])).catch(() => []));
const cards = () => store.get("cards", {});
const save = (word, change) => store.set("cards", { ...cards(), [word]: { ...cards()[word], ...change } });
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
export const flat = (t) => ` ${t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

// A word that comes out in a talk without a reminder is owned.
export function noticeOwned(text) {
  const heard = flat(text), got = [];
  for (const [word, c] of Object.entries(cards()))
    if (!c.known && c.level >= 0 && c.level < 3 && heard.includes(flat(word))) { save(word, { level: 3 }); got.push(word); }
  return got;
}

export async function words() {
  open("Words", "Explain it, then use it. A right answer comes back later, a miss comes back tomorrow.");
  const all = await load();
  if (location.hash !== "#words") return;
  const caught = store.get("caught", []), have = cards();
  const info = (w) => ({ ...(all.find((x) => flat(x.word) === flat(w)) ?? {}), ...Object.fromEntries(Object.entries(caught.find((x) => x.word === w) ?? {}).filter(([, v]) => v)), word: w });
  const due = Object.keys(have).filter((w) => !have[w].known && have[w].due <= today());
  const newToday = Object.values(have).filter((c) => c.met === today()).length;
  const fresh = [...caught.map((x) => x.word), ...all.map((x) => x.word)].filter((w, i, a) => !have[w] && a.indexOf(w) === i);
  const queue = [...due, ...fresh.slice(0, Math.max(0, NEW_A_DAY - newToday))];

  const word = el("input", { id: "catch" }), meaning = el("textarea", { id: "catchMeaning" });
  const add = btn("Catch it", () => {
    const w = word.value.trim();
    if (!w) { word.focus(); return; }
    store.set("caught", [{ word: w, meaning: meaning.value.trim(), usage_source: "You caught this one" }, ...caught.filter((x) => flat(x.word) !== flat(w))]);
    words();
  });
  const levels = LEVELS.map((name, i) => `${name} ${Object.values(have).filter((c) => !c.known && c.level === i).length}`).join(", ");
  step(-1, queue.length ? `${queue.length} word${queue.length === 1 ? "" : "s"} up` : "Nothing due today", levels,
    queue.length ? el("p", { className: "ask", textContent: queue.slice(0, 5).join(", ") }) : "",
    row(queue.length ? btn("Start", () => meet(queue.map(info), 0)) : finishDrill("words")),
    el("h2", { textContent: "Word catcher" }), el("p", { textContent: "Ran into a word? Add it and it goes to the front of the line." }),
    el("label", { htmlFor: "catch", textContent: "The word" }), word,
    el("label", { htmlFor: "catchMeaning", textContent: "What it means, if you know. If it's in the word list, that fills in by itself." }), meaning, row(add),
    el("p", {}, el("small", { textContent: "Definitions and origins from Wiktionary via Kaikki.org (CC BY-SA). Conversation examples from the Santa Barbara Corpus of Spoken American English, Du Bois et al. (CC BY-ND 3.0 US). Word frequency from SUBTLEX-US, Brysbaert and New (2009)." })));
}

// Names the source under the text, with a link when there is one.
function credit(source) {
  const url = source.match(/https?:\/\/\S+/)?.[0], name = source.replace(/,?\s*https?:\/\/\S+/, "").trim() || "Wiktionary, via Kaikki";
  return el("small", {}, url ? el("a", { href: url, target: "_blank", rel: "noopener", textContent: name }) : name);
}

function card(w) {
  const dl = el("dl", { className: "card" });
  const line = (name, text, source) => text && dl.append(el("dt", { textContent: name }), el("dd", {}, text, source ? credit(source) : ""));
  line("Meaning", w.meaning || "Not in the list yet. Look it up, then add it with the word catcher.", w.meaning && w.meaning_source);
  line("A real person using it", w.usage, w.usage_source);
  line("Where it comes from", w.origin);
  line("How common", w.level);
  return dl;
}

function meet(queue, i) {
  const w = queue[i];
  if (!w) {
    step(3, "Words done", `You went through ${queue.length}.`, finishDrill("words"));
    return;
  }
  const next = () => meet(queue, i + 1), old = cards()[w.word];
  if (!old) {
    step(0, w.word, `Word ${i + 1} of ${queue.length}, new to you.`, card(w), row(
      btn("I'm ready to explain it", () => { save(w.word, { level: 0, gap: 1, met: today(), due: inDays(1) }); explain(); }),
      btn("Know it already", () => { save(w.word, { known: true }); next(); }, true)));
  } else explain();

  function explain() {
    step(1, w.word, "Explain it out loud like a friend just asked. The meaning is hidden.",
      recorder("Explain it", (r, blob) => {
        keep(`Words: explaining ${w.word}`, blob);
        const text = textOf(r);
        log("Words, explain", w.word, text);
        step(1, w.word, "Here's what you said, then what it means. You make the call.", said(text), card(w), row(
          btn("I had it", () => use(true)), btn("I missed it", () => use(false), true)));
      }));
  }
  function use(knew) {
    if (knew && cards()[w.word].level < 1) save(w.word, { level: 1 });
    step(2, w.word, "Now use it in your own sentence, about something from your real life.",
      recorder("Use it", (r, blob) => {
        keep(`Words: using ${w.word}`, blob);
        const text = textOf(r), heard = flat(text).includes(flat(w.word));
        log("Words, use", w.word, text);
        const mark = (natural) => {
          const c = cards()[w.word], right = knew && natural, gap = right ? Math.round((c.gap || 1) * 2.5) : 1;
          save(w.word, { gap, due: inDays(gap), level: natural ? Math.max(2, c.level) : c.level });
          next();
        };
        step(2, "Would you say it to a friend?", heard ? "The app heard the word in there." : "The app didn't hear the word. It may have misheard you, so you decide.", said(text), row(
          btn("Yes, it sounded like me", () => mark(true)), btn("No, it was forced", () => mark(false), true),
          btn("Say it again", () => use(knew), true)));
      }));
  }
}
