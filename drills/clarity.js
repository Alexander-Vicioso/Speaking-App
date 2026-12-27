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
// A shot chart for the line. A ring is a make, a cross is a miss.
const marked = (words, bad) => el("div", { className: "shots" },
  ...words.map((w, i) => {
    const s = el("span", { className: bad.has(i) ? "miss" : "", textContent: w });
    if (bad.has(i)) s.title = "Missed";
    return s;
  }));
const STEPS = ["Read", "Judge", "Exaggerate", "Normal"];

export function clarity() {
  open("Clarity", "Read a line, see which words the app misheard, and take them again.");
  const lines = store.get("lines", []);
  const text = el("textarea", { id: "lineText" }), who = el("input", { id: "lineWho" });
  const add = el("button", { textContent: "Use this line" });
  add.onclick = () => {
    if (!text.value.trim()) { text.focus(); return; }
    const line = { text: text.value.trim(), who: who.value.trim() || "You" };
    store.set("lines", [line, ...lines.filter((l) => l.text !== line.text)].slice(0, 50));
    readLine(line);
  };
  const list = [...lines, STAND_IN].map((l) => el("div", { className: "pick" },
    el("p", { className: "line", textContent: l.text }),
    el("div", { className: "row" }, el("button", { textContent: "Take this line", onclick: () => readLine(l) }), el("span", { className: "dim", textContent: l.who }))));
  step(-1, "Pick a line", "Real speakers, or something you said yourself.", ...list,
    el("h2", { textContent: "Add a line" }),
    el("p", { textContent: "From a real speaker's transcript, or something you said yourself." }),
    el("label", { htmlFor: "lineText", textContent: "The line" }), text,
    el("label", { htmlFor: "lineWho", textContent: "Who said it" }), who,
    el("div", { className: "row" }, add));
}

const step = (...a) => show(STEPS, ...a);
function readLine(line) {
  const words = line.text.split(/\s+/);
  const heardWords = (r) => r.lines.flatMap((l) => l.text.split(/\s+/));
  step(0, "Read it once", "Your normal voice and speed.", el("p", { className: "line", textContent: line.text }),
    recorder("Record", (r, blob) => { keep("Clarity: first read", blob); guess(missed(words, heardWords(r))); }));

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
    step(1, "You judge first", "Listen back and tap any word that came out unclear.", audio,
      el("div", { className: "shots" }, ...chips),
      el("div", { className: "row" }, el("button", { textContent: "Show what it heard", onclick: () => compare(first, mine) })));
  }

  function compare(first, mine) {
    const work = new Set([...first, ...mine]), both = [...first].filter((i) => mine.has(i)).length;
    if (!work.size) {
      step(4, "It heard every word", "You didn't mark any either, so there's nothing to exaggerate.", marked(words, first), again(), done());
      return;
    }
    step(2, `${words.length - first.size} of ${words.length} words landed`, `You marked ${mine.size}, and ${both} matched. The app can mishear a word you said fine, so trust your ear too.`,
      marked(words, first),
      el("h2", { textContent: "Now exaggerate these" }),
      el("p", { textContent: "Say the whole line and stretch every sound in the marked words. It should feel silly." }),
      marked(words, work),
      recorder("Record it exaggerated", (_, blob) => { keep("Clarity: exaggerated", blob); normal(first, work); }));
  }

  function normal(first, work) {
    step(3, "Now say it normally", "Keep the shape of those words and drop the silliness.", marked(words, work),
      recorder("Record it normally", (r, blob) => {
        keep("Clarity: normal", blob);
        const last = missed(words, heardWords(r));
        step(4, `${words.length - first.size} landed before, ${words.length - last.size} now`, "One line can't prove you improved. It shows which words to watch.", marked(words, last), again(), done());
      }));
  }
  const again = () => row(btn("Same line again", () => readLine(line), true), btn("Another line", clarity, true));
  const done = () => finishDrill("clarity");
}
