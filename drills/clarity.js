// Clarity: read a line, judge it, exaggerate the words that missed, then say it normally.
import { $, el, store, takes, keep, recorder, open, step as show, row, btn, finishDrill } from "../core/ui.js";

const STAND_IN = { text: "The world will little note, nor long remember what we say here, but it can never forget what they did here.", who: "Abraham Lincoln, Gettysburg Address, 1863" };
const plain = (w) => w.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]/gu, "");

// Lines up what was meant with what was heard and returns the positions that were missed.
function missed(target, heard) {
  const a = target.map(plain), b = heard.map(plain).filter(Boolean);
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = new Set();
  for (let i = 0, j = 0; i < a.length; ) {
    if (j < b.length && a[i] === b[j]) { i++; j++; }
    else if (j < b.length && t[i][j + 1] >= t[i + 1][j]) j++;
    else { if (a[i]) out.add(i); i++; }
  }
  return out;
}
// The line, with the words the app misheard underlined.
const marked = (words, bad) => el("p", { className: "words" },
  ...words.flatMap((w, i) => [bad.has(i) ? el("span", { className: "off", textContent: w, title: "Not recognized" }) : w, " "]));
const STEPS = ["Read", "Assess", "Emphasize", "Repeat"];

export function clarity() {
  open("Articulation", "Read a passage, find the unclear words, and correct them.");
  const lines = store.get("lines", []);
  const text = el("textarea", { id: "lineText" }), who = el("input", { id: "lineWho" });
  const add = el("button", { textContent: "Use this passage" });
  add.onclick = () => {
    if (!text.value.trim()) { text.focus(); return; }
    const line = { text: text.value.trim(), who: who.value.trim() || "You" };
    store.set("lines", [line, ...lines.filter((l) => l.text !== line.text)].slice(0, 50));
    readLine(line);
  };
  const list = [...lines, STAND_IN].map((l) => el("div", { className: "pick" },
    el("p", { className: "line", textContent: l.text }),
    el("div", { className: "row" }, el("button", { textContent: "Select", onclick: () => readLine(l) }), el("span", { className: "dim", textContent: l.who }))));
  step(-1, "Select a passage", "From a published speaker, or in your own words.", ...list,
    el("h2", { textContent: "Add a passage" }),
    el("p", { textContent: "Paste a line from a transcript, or something you have said." }),
    el("label", { htmlFor: "lineText", textContent: "Passage" }), text,
    el("label", { htmlFor: "lineWho", textContent: "Speaker" }), who,
    el("div", { className: "row" }, add));
}

const step = (...a) => show(STEPS, ...a);
function readLine(line) {
  const words = line.text.split(/\s+/);
  const heardWords = (r) => r.lines.flatMap((l) => l.text.split(/\s+/));
  const passage = marked(words, new Set());
  step(0, "Read the passage", "Use your normal voice and speed.", passage,
    recorder("Record", (r, blob) => { keep("Articulation: first reading", blob); guess(missed(words, heardWords(r))); }, { read: passage }));

  // Alexander judges first, then the app shows what it heard.
  function guess(first) {
    const mine = new Set();
    const chips = words.map((w, i) => {
      const b = el("button", { textContent: w });
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => { mine.has(i) ? mine.delete(i) : mine.add(i); b.setAttribute("aria-pressed", String(mine.has(i))); };
      return b;
    });
    const audio = el("audio", { controls: true, src: URL.createObjectURL(takes.at(-1).blob) });
    step(1, "Assess your clarity", "Listen to your recording and select any word that sounded unclear.", audio,
      el("div", { className: "words" }, ...chips.flatMap((c) => [c, " "])),
      el("div", { className: "row" }, el("button", { textContent: "Compare with transcript", onclick: () => compare(first, mine) })));
  }

  function compare(first, mine) {
    const work = new Set([...first, ...mine]), both = [...first].filter((i) => mine.has(i)).length;
    if (!work.size) {
      step(4, "Every word was recognized", "You marked none as unclear, so no correction is needed.", marked(words, first), done());
      return;
    }
    const passage = marked(words, work);
    step(2, `${words.length - first.size} of ${words.length} words recognized`, `You marked ${mine.size}, and ${both} matched the transcript. Recognition isn't perfect, so weigh your own judgment too.`,
      marked(words, first),
      el("h2", { textContent: "Emphasize the marked words" }),
      el("p", { textContent: "Read the whole passage and over-pronounce every sound in the marked words." }),
      passage,
      recorder("Record with emphasis", (_, blob) => { keep("Articulation: with emphasis", blob); normal(first, work); }, { read: passage }));
  }

  function normal(first, work) {
    const passage = marked(words, work);
    step(3, "Repeat at normal speed", "Keep the clarity and return to your natural voice.", passage,
      recorder("Record final reading", (r, blob) => {
        keep("Articulation: final reading", blob);
        const last = missed(words, heardWords(r));
        step(4, `Words recognized: ${words.length - first.size} before, ${words.length - last.size} after`, "The underlined words were not recognized and are worth practicing again.", marked(words, last), done());
      }, { read: passage }));
  }
  const done = () => finishDrill("clarity", btn("Repeat passage", () => readLine(line), true), btn("New passage", clarity, true));
}
