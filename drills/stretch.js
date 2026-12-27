// Stretch and Cut: about five words, longer, longer, then back to about five.
import { el, keep, recorder, open, step as show, row, btn, textOf, wordsOf, finishDrill } from "../core/ui.js";
import { log } from "../core/score.js";

const ROUNDS = [
  ["Idea", "Say one idea in about five words", "Any opinion you really hold. One breath.", 5],
  ["Why?", "Why?", "Say it again with the reason attached.", 0],
  ["So what?", "So what?", "Keep going. Tell them why it matters.", 0],
  ["Cut", "Now cut it back to about five words", "Keep only what you'd fight for.", 5],
];

export function stretch() {
  open("Stretch and Cut", "Make one idea longer, then cut it back down.");
  round(0, []);
}

function round(n, got) {
  const bars = () => {
    const most = Math.max(...got.map((g) => g.count), 1);
    return got.map((g) => {
      const bar = el("div", { className: "bar", textContent: `${g.count} word${g.count === 1 ? "" : "s"}` });
      bar.style.width = `max(96px, ${(g.count / most) * 100}%)`;
      return el("div", {}, bar, el("p", { textContent: g.text }));
    });
  };
  const names = ROUNDS.map((r) => r[0]);
  if (n === ROUNDS.length) {
    const [first, , long, last] = got;
    show(names, n, `${first.count}, then ${long.count}, then ${last.count}`, "Is the last one sharper than the first? If not, run it again.", ...bars(),
      finishDrill("stretch", btn("Another idea", stretch, true)));
    return;
  }
  const [name, title, hint, aim] = ROUNDS[n];
  show(names, n, title, hint, recorder("Say it", (r, blob) => {
    const text = textOf(r), count = wordsOf(text).length, before = got.at(-1)?.count ?? 0;
    const nudge = aim && count > aim + 3 ? `That's ${count} words. Aim for about ${aim}.` : !aim && count <= before ? `That's ${count} words, no longer than last time. Stretch it.` : "";
    const on = () => { keep(`Stretch and Cut: ${name}`, blob); log("Stretch and Cut", name, text); round(n + 1, [...got, { text, count }]); };
    if (!nudge) return on();
    show(names, n, title, nudge, el("blockquote", { textContent: text }), row(btn("Take it again", () => round(n, got)), btn("Keep it", on, true)));
  }), ...bars());
}
