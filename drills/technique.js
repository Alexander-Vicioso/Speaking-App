// The four technique modes in Articulation, adapted from exercises in Fairbanks, Voice and Articulation Drillbook.
import { el, store, today, dayName, wordsOf, keep, recorder, review, open, step as show, row, btn, table, split, secs, mmss, finishDrill } from "../core/ui.js";
import { wordsIn, align, missed, marked, choose, heardWords } from "../core/match.js";
import { SOUNDS } from "./passages.js";
import { clarity } from "./clarity.js";
import { mouthPair, wake } from "../art/mouths.js";

// How a passage is named in the daily report.
export const quote = (line) => { const w = wordsOf(line.text); return `“${w.slice(0, 9).join(" ").replace(/[,;:.]$/, "")}${w.length > 9 ? "…" : ""}” ${line.who}`; };
const listen = (label, blob) => el("div", {}, el("h2", { textContent: label }), el("audio", { controls: true, src: URL.createObjectURL(blob) }));
function done(mode, again) {
  store.set("modes", { ...store.get("modes", {}), [mode]: today() });
  return finishDrill("clarity", btn("Repeat", again, true), btn("Other modes", clarity, true));
}

/* ---------- Sound contrasts: hear the difference in pairs, then keep it in sentences ---------- */
export function sounds() {
  const past = store.get("sounds", {});
  open("Sound contrasts");
  show([], 0, "Choose a pair of sounds", "Open the one you most want to separate.", table(["Sounds", ["Last result", "opt"], ["", "num"]], SOUNDS.map((s) => [
    el("div", {}, el("b", { textContent: s.name }), el("small", { textContent: s.example })),
    [past[s.id] ? `${past[s.id].right} of ${past[s.id].of} words, ${dayName(past[s.id].date)}` : "Not yet", "opt dim"], [btn("Open", () => sound(s), true), "num"]]), "list modes"));
}
function sound(s) {
  const steps = ["Contrast", "Assess", "Sentences", "Results"], step = (...a) => show(steps, ...a), words = wordsOf(s.text);
  const grid = () => el("ol", { className: "pairs" }, ...s.pairs.map(([a, b]) => el("li", {}, el("span", { textContent: a }), el("span", { textContent: b }))));
  const pairs = grid(), mouths = el("div");
  mouths.innerHTML = mouthPair(s.id); // our own drawings, with no outside text
  wake(mouths);
  step(0, "Read each pair aloud", "Exaggerate the difference and pause between pairs.", pairs, el("h2", { textContent: s.name }), el("p", { textContent: s.how }), mouths,
    recorder("Record pairs", (_, blob) => { keep(`Sound contrasts: ${s.name}, pairs`, blob); judge(blob); }, { track: false, read: pairs, least: 0 }));

  function judge(blob) {
    const same = new Set();
    const list = el("ol", { className: "pairs" }, ...s.pairs.map(([a, b], i) => {
      const pick = el("button", { textContent: `${a}, ${b}` });
      pick.setAttribute("aria-pressed", "false");
      pick.onclick = () => { same.has(i) ? same.delete(i) : same.add(i); pick.setAttribute("aria-pressed", String(same.has(i))); };
      return el("li", {}, pick);
    }));
    step(1, "Could a listener tell them apart?", "Select every pair that sounded alike. Speech recognition is unreliable on single words, so this judgment is yours.",
      el("audio", { controls: true, src: URL.createObjectURL(blob) }), list,
      row(btn("Continue to sentences", () => sentences(same)), btn("Record pairs again", () => sound(s), true)));
  }
  function sentences(same) {
    const passage = marked(words, new Set());
    step(2, "Use the sounds in sentences", same.size ? `Take extra care with ${[...same].map((i) => s.pairs[i].join(" and ")).join("; ")}.` : "Keep the same difference at your normal speed.", passage,
      recorder("Record sentences", (r, blob) => {
        keep(`Sound contrasts: ${s.name}, sentences`, blob);
        const off = missed(words, heardWords(r)), right = words.length - off.size, before = store.get("sounds", {})[s.id];
        store.set("sounds", { ...store.get("sounds", {}), [s.id]: { right, of: words.length, date: today() } });
        step(3, `${right} of ${words.length} words recognized`, `${before ? `Last time, ${before.right}. ` : ""}${off.size ? "The underlined words were not recognized. Listen before you decide whether they were unclear." : "Listen once to confirm that the sounds stayed distinct."}`,
          marked(words, off), listen("Recording", blob), done("sounds", () => sound(s)));
      }, { read: passage }));
  }
}

/* ---------- Sentence stress: key words alone, the rest alone, then the whole passage ---------- */
export function stress(line) {
  const steps = ["Select", "Key words", "Remainder", "Full passage", "Compare"], step = (...a) => show(steps, ...a);
  const words = wordsIn(line.text), key = new Set(), most = Math.max(1, Math.floor(words.length / 2));
  open("Sentence stress");
  const error = el("p", { className: "dim" });
  error.setAttribute("role", "status");
  step(0, "Select the key words", `Choose the words a listener needs in order to follow the meaning. Select ${most} at most.`, choose(words, key), row(btn("Continue", () => {
    if (!key.size || key.size > most) { error.textContent = key.size ? `You selected ${key.size}. Reduce them to ${most} or fewer.` : "Select at least one word."; return; }
    const rest = new Set(words.map((_, i) => i).filter((i) => !key.has(i)));
    read(1, "Read only the key words", "Leave a short silence where the other words would be.", rest, "faded", (one) =>
      read(2, "Read only the remaining words", "Notice how little they say alone. In the full reading, they should be lighter and quicker.", key, "faded", () =>
        read(3, "Read the full passage", "Stress the highlighted words with pitch, length or volume. Keep the rest light.", key, "strong", (full) =>
          step(4, "Compare the readings", "In the full reading, do the key words stand out as clearly as they did alone?", listen("Key words only", one), listen("Full passage", full), marked(words, key, "strong", "Key word"),
            done("stress", () => stress(line))))));
  })), error);

  function read(n, title, hint, set, className, next) {
    const passage = marked(words, set, className, "");
    step(n, title, hint, passage, recorder("Record", (_, blob) => { keep(`Sentence stress: ${title.toLowerCase()}`, blob, quote(line)); next(blob); }, { track: false, read: passage, least: 0 }));
  }
}

/* ---------- Phrasing: plan the pauses, read, then hold each one longer ---------- */
export function phrasing(line) {
  const steps = ["Plan", "Read", "Extend", "Review"], step = (...a) => show(steps, ...a), words = wordsIn(line.text), plan = new Set();
  open("Phrasing");
  const lined = () => barred(words, plan);
  const error = el("p", { className: "dim" });
  error.setAttribute("role", "status");
  step(0, "Plan your pauses", "Select each word you want to pause after. Mark the end of an idea, or the moment before an important word.", choose(words, plan), row(btn("Continue", () => {
    plan.delete(words.length - 1);
    if (!plan.size) { error.textContent = "Select at least one word before the end of the passage."; return; }
    const one = lined();
    step(1, "Read with your pauses", "Stop at each bar for about one second. Run the words between bars together.", one, recorder("Record", (r, blob) => {
      keep("Phrasing: first reading", blob, quote(line));
      const two = lined();
      step(2, "Hold each pause twice as long", "It will feel too long. Listeners usually need more time than speakers expect.", two, recorder("Record longer pauses", (r2, blob2) => {
        keep("Phrasing: longer pauses", blob2, quote(line));
        const a = landed(words, plan, r), b = landed(words, plan, r2);
        if (!r.pauses.length && !r2.pauses.length) {
          step(3, "No pauses were long enough to measure", "A pause counts from half a second. Background noise can also hide them. Stop fully at each bar, breathe, and read it again.", listen("Longer pauses", blob2), listen("First reading", blob), row(btn("Read again", () => phrasing(line))), done("phrasing", () => phrasing(line)));
          return;
        }
        step(3, "Which reading would you rather listen to?", "Play both. Many speakers find that the longer version sounds closer to normal than it felt.", split(
          [el("h2", { textContent: "Longer pauses" }), review(r2, blob2), el("h2", { className: "later", textContent: "First reading" }), review(r, blob)],
          [table(["", ["First", "num"], ["Longer", "num"]], [
            ["Planned pauses", [plan.size, "num"], [plan.size, "num"]], ["Where you planned", [a.hit, "num"], [b.hit, "num"]],
            ["Elsewhere", [a.extra, "num"], [b.extra, "num"]], ["Average length", [secs(a.mean), "num"], [secs(b.mean), "num"]]]),
           el("p", { className: "note", textContent: "Silences of half a second or more are counted. Positions are approximate." }), done("phrasing", () => phrasing(line))]));
      }, { track: false, read: two }));
    }, { read: one }));
  })), error);
}

// The passage with a bar at each planned pause.
export const barred = (words, plan) => el("p", { className: "words" }, ...words.flatMap((w, i) => [w, plan.has(i) ? el("i", { className: "rest", title: "Pause" }) : "", " "]));
// Where the pauses of a reading fell, against the places planned for them.
// Speech is split at every pause, so the last word before each one shows where it was.
export function landed(words, plan, r) {
  const at = align(words, heardWords(r)), hits = new Set();
  let extra = 0;
  for (const p of r.pauses) {
    const said = r.lines.filter((l) => l.end <= p.start + 0.05).reduce((n, l) => n + wordsOf(l.text).length, 0);
    const where = at.slice(0, said).findLast((i) => i >= 0) ?? -1;
    const near = [where, where + 1, where - 1].find((i) => plan.has(i) && !hits.has(i));
    if (near === undefined) extra++; else hits.add(near);
  }
  return { hit: hits.size, extra, mean: r.pauses.length ? r.pauses.reduce((n, p) => n + p.end - p.start, 0) / r.pauses.length : 0 };
}

/* ---------- Pace control: slow, fast, then the target ---------- */
const PACES = [
  ["Slow", 135, "Slow reading", "Lengthen the words themselves, not only the pauses."],
  ["Fast", 205, "Fast reading", "Keep every ending. Speed should not cost you any consonants."],
  ["Target", 165, "Target pace", "Settle between the two. Vary your speed within sentences so it doesn't sound mechanical."],
];
export function rate(line) {
  const steps = [...PACES.map((p) => p[0]), "Results"], words = wordsIn(line.text), got = [];
  open("Pace control");
  const run = (n, problem) => {
    if (n === PACES.length) return results();
    const [name, wpm, title, hint] = PACES[n], aim = Math.round((words.length / wpm) * 60), passage = marked(words, new Set());
    show(steps, n, `${title}: finish in about ${mmss(aim)}`, `${problem ?? hint} That is ${wpm} words per minute.`, passage, recorder("Record", (r, blob) => {
      keep(`Pace control: ${name.toLowerCase()}`, blob, quote(line));
      const spoken = Math.max(1, (r.lines.at(-1)?.end ?? r.length) - r.wait), right = words.length - missed(words, heardWords(r)).size;
      // A pace only means something when the whole passage was read.
      if (right < words.length * 0.6) { run(n, `Only ${right} of ${words.length} words were recognized, so this reading can't be timed. Read the whole passage.`); return; }
      got.push({ name, wpm, pace: Math.round((words.length / spoken) * 60), right, blob });
      run(n + 1);
    }, { aim, track: false, read: passage }));
  };
  const results = () => {
    const last = got.at(-1), close = Math.abs(last.pace - last.wpm) <= 10;
    show(steps, 3, close ? `On target at ${last.pace} words per minute` : `${last.pace} words per minute, ${last.pace > last.wpm ? "faster" : "slower"} than the target of ${last.wpm}`,
      "A pace of 160 to 170 suits reading aloud. Conversation varies more, so use this for control rather than as a rule.",
      table(["Reading", ["Target", "num"], ["Actual", "num"], ["Words recognized", "num"]], got.map((g) => [g.name, [g.wpm, "num"], [g.pace, "num"], [`${g.right} of ${words.length}`, "num"]])),
      listen("Target reading", last.blob), done("rate", () => rate(line)));
  };
  run(0);
}
