// The word itself, large, with how to say it: the syllables, the stress, the sounds and a voice to copy.
// The sounds for library words come from words/say.json and the audio from words/audio. Words you add are read by the browser's own voice.
import { el, btn, row, hooks } from "./ui.js";

let list;
const load = () => (list ??= fetch(new URL("../words/say.json", import.meta.url)).then((r) => (r.ok ? r.json() : {})).catch(() => { list = null; return {}; }));
const file = (word, slow) => new URL(`../words/audio/${word.toLowerCase().replaceAll(" ", "-").replaceAll("é", "e")}${slow ? "-slow" : ""}.mp3`, import.meta.url).href;
const ORDER = ["first", "second", "third", "fourth", "fifth", "sixth"];
// The first letter only, so that "ad hominem" becomes "Ad hominem".
export const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);

let audio = null;
export function hushWord() { audio?.pause(); audio = null; globalThis.speechSynthesis?.cancel(); }
addEventListener("hashchange", hushWord);
hooks.quiet = hushWord; // a recording must not pick up the voice

function browserVoice(word, slow) {
  const line = new SpeechSynthesisUtterance(word);
  line.lang = "en-US";
  line.rate = slow ? 0.5 : 0.9;
  speechSynthesis.speak(line);
}

// How to say it, in one sentence: where the stress falls and what the stressed vowel sounds like.
const spell = (part) => part.map((s) => s[0]).join("");
function stressLine({ parts, like }) {
  const vowel = `Its vowel is the one in "${like}".`, part = parts.find((p) => p.some((s) => s[2] === 1)), at = part.findIndex((s) => s[2] === 1);
  if (parts.length > 1) return `The main stress falls on "${spell(part)}"${part.length > 1 ? `, on its ${at === part.length - 1 ? "last" : ORDER[at]} syllable` : ""}. ${vowel}`;
  return part.length === 1 ? `One syllable. ${vowel}` : `Stress the ${at === part.length - 1 ? "last" : ORDER[at]} syllable. ${vowel}`;
}

export function wordHead(w) {
  const box = el("div", { className: "word" }, el("h2", { textContent: capital(w.word) })), say = el("div", { className: "say" });
  box.append(say);
  load().then((all) => {
    const s = all[w.word.toLowerCase()];
    if (!s && !globalThis.speechSynthesis) return;
    const note = el("p", { className: "note" });
    note.setAttribute("role", "status");
    const play = (slow) => {
      hushWord();
      note.textContent = "";
      if (!s) return browserVoice(w.word, slow);
      audio = new Audio(file(w.word, slow));
      audio.play().catch((e) => { if (e.name !== "AbortError") note.textContent = "The audio couldn't be played. Check your connection, then try again."; });
    };
    const hear = row(btn("▶ Hear it", () => play(false)), btn("Slowly", () => play(true), true));
    if (!s) { say.append(hear, el("p", { className: "dim", textContent: "You added this word, so your browser's own voice reads it. No syllable guide is available." })); return; }
    const guide = el("div", { className: "sylls" }, ...s.parts.map((p) => el("div", {}, ...p.map(([letters, sound, stress]) =>
      el("span", { className: stress === 1 ? "main" : "" }, el("b", { textContent: stress === 1 ? sound.toUpperCase() : sound }), el("small", { textContent: letters }))))));
    guide.setAttribute("role", "img");
    guide.setAttribute("aria-label", `Pronounced ${s.parts.map((p) => p.map((x) => x[1]).join("-")).join(" ")}`);
    say.append(guide, hear, el("p", {}, el("b", { textContent: stressLine(s) }), " ", el("span", { className: "ipa", textContent: `/${s.ipa}/` }), s.also ? ` Also heard: ${s.also}.` : ""), note);
  });
  return box;
}
