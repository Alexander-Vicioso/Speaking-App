// Articulation: read a passage and correct the unclear words, or work on one technique at a time.
import { el, store, takes, keep, annotate, recorder, open, step as show, row, btn, field, table, dayName, finishDrill } from "../core/ui.js";
import { wordsIn, missed, marked, choose, heardWords } from "../core/match.js";
import { PASSAGES } from "./passages.js";
import { MORE_PASSAGES } from "../content/library.js";
import { diagram } from "../art/diagrams.js";
import { quote, sounds, stress, phrasing, rate } from "./technique.js";

const STEPS = ["Read", "Assess", "Emphasize", "Repeat"];
const MODES = [
  ["reading", "Passage reading", "Find the words that sound unclear and correct them", () => pickPassage(readLine)],
  ["sounds", "Sound contrasts", "Correct one specific sound that blurs when you speak quickly", () => sounds()],
  ["stress", "Sentence stress", "Give weight to the words that carry the meaning", () => pickPassage(stress)],
  ["phrasing", "Phrasing", "Decide where to pause, and for how long", () => pickPassage(phrasing)],
  ["rate", "Pace control", "Read slowly, quickly, then at a steady target pace", () => pickPassage(rate, 30)],
];

// Sound contrasts are there for a specific problem, so they are never the daily suggestion.
const DAILY = MODES.filter(([id]) => id !== "sounds");
export const suggestedMode = () => DAILY[Math.floor(new Date().setHours(12) / 864e5) % DAILY.length];

export function clarity() {
  open("Articulation");
  const last = store.get("modes", {}), suggested = suggestedMode()[0];
  const rows = table(["Mode", ["Last practiced", "opt"], ["", "num"]], MODES.map(([id, name, what, run]) => [
    el("div", { className: "withArt" }, diagram(id), el("b", { textContent: name }), el("small", { textContent: id === suggested ? `${what}. Suggested today.` : what })),
    [last[id] ? dayName(last[id]) : "Not yet", "opt dim"], [btn("Open", run, id !== suggested), "num"]]), "list modes");
  show([], 0, "Choose one mode", "One is enough for a session. Today's suggestion is highlighted.", rows);
  [...rows.tBodies[0].rows].forEach((r, i) => r.classList.toggle("now", MODES[i][0] === suggested));
}

function pickPassage(next, least = 0) {
  const lines = store.get("lines", []);
  const text = field({ id: "lineText" }), who = el("input", { id: "lineWho" });
  const add = btn("Use this passage", () => {
    if (!text.value.trim()) { text.focus(); return; }
    const line = { text: text.value.trim(), who: who.value.trim() || "You" };
    store.set("lines", [line, ...lines.filter((l) => l.text !== line.text)].slice(0, 50));
    next(line);
  });
  // A few at a time, starting from a different place each day.
  const library = [...PASSAGES, ...MORE_PASSAGES].filter((x) => x.text.split(/\s+/).length >= 45), from = (Math.floor(new Date().setHours(12) / 864e5) * 5) % library.length;
  const list = [...lines, ...library.slice(from), ...library.slice(0, from)].filter((l) => l.text.split(/\s+/).length >= least).map((l) => el("div", { className: "pick" },
    el("p", { className: "line", textContent: l.text }), row(btn("Select", () => next(l)), l.url ? el("a", { className: "dim", href: l.url, target: "_blank", rel: "noopener", textContent: l.who }) : el("span", { className: "dim", textContent: l.who }))));
  list.slice(5).forEach((x) => { x.hidden = true; });
  const more = btn("Show more passages", () => { const hidden = list.filter((x) => x.hidden); hidden.slice(0, 10).forEach((x) => { x.hidden = false; }); more.hidden = hidden.length <= 10; }, true);
  more.hidden = list.length <= 5;
  show([], 0, "Select a passage", least ? "Longer passages give a more reliable pace, so short ones are left out." : "From a published speech, or in your own words.", ...list, more,
    el("h2", { textContent: "Add a passage" }),
    el("p", { textContent: "Paste a line from a transcript, or something you have said." }),
    el("label", { htmlFor: "lineText", textContent: "Passage" }), text,
    el("label", { htmlFor: "lineWho", textContent: "Speaker" }), who, row(add));
}

const step = (...a) => show(STEPS, ...a);
function readLine(line) {
  const words = wordsIn(line.text);
  const passage = marked(words, new Set());
  step(0, "Read the passage", "Use your normal voice and speed.", passage,
    recorder("Record", (r, blob) => { keep("Articulation: first reading", blob, quote(line)); const lost = missed(words, heardWords(r)); annotate(blob, { result: lost.size ? `${lost.size} word${lost.size === 1 ? "" : "s"} not recognized` : "Every word recognized", missed: [...lost].map((i) => words[i]).slice(0, 12), of: words.length }); guess(lost); }, { read: passage }));

  // Alexander judges first, then the app shows what it heard.
  function guess(first) {
    const mine = new Set();
    const audio = el("audio", { controls: true, src: URL.createObjectURL(takes.at(-1).blob) });
    step(1, "Assess your clarity", "Listen to your recording and select any word that sounded unclear.", audio,
      choose(words, mine), row(btn("Continue", () => compare(first, mine))));
  }

  function compare(first, mine) {
    const work = new Set([...first, ...mine]);
    if (!work.size) {
      step(4, "Every word was recognized", "You marked none as unclear, so no correction is needed.", marked(words, first), done());
      return;
    }
    const app = first.size ? `The app was unsure of ${first.size} word${first.size === 1 ? "" : "s"}` : "The app recognized every word", you = mine.size ? `you selected ${mine.size}` : "you selected none";
    const passage = choose(words, work);
    step(2, "Confirm the words to practice", `${app}, and ${you}. The app can mishear a clear word, so deselect any that sounded clear to you.`,
      el("audio", { controls: true, src: URL.createObjectURL(takes.at(-1).blob) }), passage,
      row(btn("Practice these words", () => (work.size ? emphasize(work) : step(4, "No words to correct", "You judged every word to be clear.", marked(words, work), done())))));
  }

  function emphasize(work) {
    const passage = marked(words, work);
    step(2, "Emphasize the marked words", "Read the whole passage and over-pronounce every sound in the marked words.", passage,
      recorder("Record with emphasis", (_, blob) => { keep("Articulation: with emphasis", blob, quote(line)); normal(work); }, { read: passage }));
  }

  function normal(work) {
    const passage = marked(words, work);
    step(3, "Repeat at normal speed", "Keep the clarity and return to your natural voice.", passage,
      recorder("Record final reading", (r, blob) => {
        keep("Articulation: final reading", blob, quote(line));
        const last = missed(words, heardWords(r)), left = [...work].filter((i) => last.has(i)).length, sound = (name) => takes.findLast((t) => t.name === `Articulation: ${name}`);
        annotate(blob, { result: `${work.size - left} of ${work.size} practice words now clear`, missed: [...work].filter((i) => last.has(i)).map((i) => words[i]).slice(0, 12), of: words.length });
        step(4, `${work.size - left} of ${work.size} practice word${work.size === 1 ? "" : "s"} recognized`, left ? "The app still missed the underlined words. Compare the two recordings and trust your ear over the count." : "The app recognized every word you practiced. Compare the two recordings to hear the difference.",
          marked(words, new Set([...work].filter((i) => last.has(i)))),
          ...["first reading", "final reading"].flatMap((n) => [el("h2", { textContent: n[0].toUpperCase() + n.slice(1) }), el("audio", { controls: true, src: URL.createObjectURL(sound(n).blob) })]), done());
      }, { read: passage }));
  }
  const done = () => {
    store.set("modes", { ...store.get("modes", {}), reading: new Date().toLocaleDateString("en-CA") });
    return finishDrill("clarity", btn("Repeat passage", () => readLine(line), true), btn("Other modes", clarity, true));
  };
}
