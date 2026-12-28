// Expand and Condense: about five words, longer, longer, then back to about five.
import { el, keep, recorder, open, step as show, row, btn, textOf, wordsOf, finishDrill } from "../core/ui.js";
import { log } from "../core/score.js";
import { OPINIONS } from "../content/library.js";

const ROUNDS = [
  ["State", "State one opinion in about five words", "Choose something you believe. If nothing comes to mind, use the subject below.", 5],
  ["Explain", "Why is it true?", "Restate the idea and include your reason.", 0],
  ["Extend", "Why does it matter?", "Restate it again and add the consequence.", 0],
  ["Condense", "Reduce it to about five words", "Keep only what is essential, and don't reuse your first version.", 5],
];

export function stretch() {
  open("Expand and Condense", "Develop one idea in stages, then reduce it to its core.");
  round(0, [], OPINIONS[Math.floor(Math.random() * OPINIONS.length)]);
}

function round(n, got, subject) {
  const bars = () => {
    const most = Math.max(...got.map((g) => g.count), 1);
    return got.map((g) => {
      const bar = el("div", { className: "length" });
      bar.style.width = `${(g.count / most) * 100}%`;
      return el("div", {}, bar, el("small", { textContent: `${g.count} word${g.count === 1 ? "" : "s"}` }), el("p", { textContent: g.text }));
    });
  };
  const names = ROUNDS.map((r) => r[0]);
  if (n === ROUNDS.length) {
    const [first, , long, last] = got;
    show(names, n, `${first.count} words, then ${long.count}, then ${last.count}`, "Compare the first and last versions. The last should be more precise.", ...bars(),
      finishDrill("stretch", btn("New idea", stretch, true)));
    return;
  }
  const [name, title, hint, aim] = ROUNDS[n];
  show(names, n, title, hint, ...(n ? [] : [el("p", { className: "ask", textContent: subject })]), recorder("Record", (r, blob) => {
    const text = textOf(r), count = wordsOf(text).length, before = got.at(-1)?.count ?? 0;
    const nudge = aim && count > aim + 3 ? `That was ${count} words. Aim for about ${aim}.` : !aim && count <= before ? `That was ${count} words, no longer than the previous version. Add more detail.` : "";
    const on = () => { keep(`Expand and Condense: ${name}`, blob); log("Expand and Condense", name, text); round(n + 1, [...got, { text, count }], subject); };
    if (!nudge) return on();
    show(names, n, title, nudge, el("blockquote", { textContent: text }), row(btn("Record again", () => round(n, got, subject)), btn("Continue anyway", on, true)));
  }), ...bars());
}
