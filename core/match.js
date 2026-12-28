// Compares what was meant to be said with what was heard.

const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const plain = (w) => w.replace(/^\W*(\d|10)\W*$/, (_, n) => NUMBERS[n]).toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]/gu, "");
// The words of a passage. A dash joins two words in print, so it is split here to keep them apart.
export const wordsIn = (text) => text.replace(/—(?=\S)/g, "— ").split(/\s+/).filter(Boolean);
export const heardWords = (r) => r.lines.flatMap((l) => l.text.split(/\s+/).filter(Boolean));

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
  // "Cannot" and "can not" sound the same.
  heard = target.some((w) => plain(w) === "cannot") ? heard.join(" ").replace(/\bcan not\b/gi, "cannot").split(" ") : heard.join(" ").replace(/\bcannot\b/gi, "can not").split(" ");
  // "Second-hand" may be written as two words.
  for (const w of target.map((x) => x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).filter((x) => /^[\p{L}\p{N}]+(-[\p{L}\p{N}]+)+$/u.test(x)))
    heard = heard.join(" ").replace(new RegExp(`\\b${w.replaceAll("-", " ")}\\b`, "gi"), w).split(" ");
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
