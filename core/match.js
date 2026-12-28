// Compares what was meant to be said with what was heard.
import { el, wordsOf } from "./ui.js";

const plain = (w) => w.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]/gu, "");
export const heardWords = (r) => r.lines.flatMap((l) => wordsOf(l.text));

// For every heard word, the position of the matching target word, or -1.
export function align(target, heard) {
  const a = target.map(plain), b = heard.map(plain), out = new Array(b.length).fill(-1);
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i][j] = a[i] && a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (a[i] && a[i] === b[j]) out[j++] = i++;
    else if (t[i][j + 1] >= t[i + 1][j]) j++;
    else i++;
  }
  return out;
}
// The positions of the target words that weren't heard.
export function missed(target, heard) {
  const found = new Set(align(target, heard));
  return new Set(target.flatMap((w, i) => (plain(w) && !found.has(i) ? [i] : [])));
}
// The passage, with some words marked.
export const marked = (words, set, className = "off", title = "Not recognized") => el("p", { className: "words" },
  ...words.flatMap((w, i) => [set.has(i) ? el("span", { className, textContent: w, title }) : w, " "]));

// A passage whose words can be selected. `set` holds the selected positions.
export const choose = (words, set) => el("div", { className: "words" }, ...words.flatMap((w, i) => {
  const b = el("button", { textContent: w });
  b.setAttribute("aria-pressed", String(set.has(i)));
  b.onclick = () => { set.has(i) ? set.delete(i) : set.add(i); b.setAttribute("aria-pressed", String(set.has(i))); };
  return [b, " "];
}));
