// Articulation: read a passage and correct the unclear words, or work on one technique at a time.
import { el, store, takes, keep, recorder, open, step as show, row, btn, table, dayName, finishDrill } from "../core/ui.js";
import { missed, marked, choose, heardWords } from "../core/match.js";
import { PASSAGES } from "./passages.js";
import { sounds, stress, phrasing, rate } from "./technique.js";

const STEPS = ["Read", "Assess", "Emphasize", "Repeat"];
const MODES = [
  ["reading", "Passage reading", "Find the words that sound unclear and correct them", () => pickPassage(readLine)],
  ["sounds", "Sound contrasts", "Separate two sounds that are easily confused", () => sounds()],
  ["stress", "Sentence stress", "Give weight to the words that carry the meaning", () => pickPassage(stress)],
  ["phrasing", "Phrasing", "Decide where to pause, and for how long", () => pickPassage(phrasing)],
  ["rate", "Pace control", "Read slowly, quickly, then at a steady target pace", () => pickPassage(rate, 30)],
];

export function clarity() {
  open("Articulation", "One mode is enough for a session. The suggestion changes each day.");
  const last = store.get("modes", {}), suggested = MODES[Math.floor(new Date().setHours(12) / 864e5) % MODES.length][0];
  const rows = table(["Mode", ["Last practiced", "opt"], ["", "num"]], MODES.map(([id, name, what, run]) => [
    el("div", {}, el("b", { textContent: name }), el("small", { textContent: id === suggested ? `${what}. Suggested today.` : what })),
    [last[id] ? dayName(last[id]) : "Not yet", "opt dim"], [btn("Open", run, id !== suggested), "num"]]), "list modes");
  show([], 0, "", "", rows);
  [...rows.tBodies[0].rows].forEach((r, i) => r.classList.toggle("now", MODES[i][0] === suggested));
}

function pickPassage(next, least = 0) {
  const lines = store.get("lines", []);
  const text = el("textarea", { id: "lineText" }), who = el("input", { id: "lineWho" });
  const add = btn("Use this passage", () => {
    if (!text.value.trim()) { text.focus(); return; }
    const line = { text: text.value.trim(), who: who.value.trim() || "You" };
    store.set("lines", [line, ...lines.filter((l) => l.text !== line.text)].slice(0, 50));
    next(line);
  });
  const list = [...lines, ...PASSAGES].filter((l) => l.text.split(/\s+/).length >= least).map((l) => el("div", { className: "pick" },
    el("p", { className: "line", textContent: l.text }), row(btn("Select", () => next(l)), el("span", { className: "dim", textContent: l.who }))));
  show([], 0, "Select a passage", least ? "Longer passages give a more reliable pace, so short ones are left out." : "From a published speech, or in your own words.", ...list,
    el("h2", { textContent: "Add a passage" }),
    el("p", { textContent: "Paste a line from a transcript, or something you have said." }),
    el("label", { htmlFor: "lineText", textContent: "Passage" }), text,
    el("label", { htmlFor: "lineWho", textContent: "Speaker" }), who, row(add));
}

const step = (...a) => show(STEPS, ...a);
function readLine(line) {
  const words = line.text.split(/\s+/);
  const passage = marked(words, new Set());
  step(0, "Read the passage", "Use your normal voice and speed.", passage,
    recorder("Record", (r, blob) => { keep("Articulation: first reading", blob); guess(missed(words, heardWords(r))); }, { read: passage }));

  // Alexander judges first, then the app shows what it heard.
  function guess(first) {
    const mine = new Set();
    const audio = el("audio", { controls: true, src: URL.createObjectURL(takes.at(-1).blob) });
    step(1, "Assess your clarity", "Listen to your recording and select any word that sounded unclear.", audio,
      choose(words, mine), row(btn("Compare with transcript", () => compare(first, mine))));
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
  const done = () => {
    store.set("modes", { ...store.get("modes", {}), reading: new Date().toLocaleDateString("en-CA") });
    return finishDrill("clarity", btn("Repeat passage", () => readLine(line), true), btn("Other modes", clarity, true));
  };
}
