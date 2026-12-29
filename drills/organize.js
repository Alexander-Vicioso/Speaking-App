// Organize It: point, reason, example, point. Then it pushes back and you answer again.
import { el, store, day, dayName, keep, recorder, review, numbers, stats, split, table, open, step as show, row, btn, textOf, finishDrill } from "../core/ui.js";
import { MORE_QUESTIONS } from "../content/library.js";
import { judge, pushback, log, withVoice, ORGANIZE, MIN_WORDS } from "../core/score.js";

// Questions only, never answers. The five monthly questions are left out so they stay a fair benchmark.
const QUESTIONS = [
  "Is it better to be liked or respected?",
  "Should you tell a friend a truth they didn't ask for?",
  "What's something most people are wrong about?",
  "What makes someone worth listening to?",
  "When is quitting the right move?",
  "Do people really change?",
  "Is it fair to judge someone by their friends?",
  "What's a rule you think should be broken?",
  ...MORE_QUESTIONS.map((x) => x.q),
];
const written = (q) => MORE_QUESTIONS.find((x) => x.q === q)?.push;
// The daily question is always one of the demanding ones.
const HARD = MORE_QUESTIONS.filter((x) => x.hard).map((x) => x.q);
export const questionFor = (days = 0) => HARD[(Math.floor(new Date().setHours(12) / 864e5) * 7 + days * 7) % HARD.length];
// A question not suggested recently, so none repeats until most have come up.
export function pick(not) {
  const asked = store.get("asked", []).slice(-Math.floor(QUESTIONS.length * 0.8)), fresh = QUESTIONS.filter((x) => x !== not && !asked.includes(x));
  const q = fresh[Math.floor(Math.random() * fresh.length)];
  store.set("asked", [...asked, q]);
  return q;
}
const STEPS = ["Answer", "Respond", "Review"];

export function organize() {
  open("Structured Response");
  ask(day().done.includes("organize") ? pick() : questionFor());
}

const SHAPE = [["Point", "Your position"], ["Reason", "Why it's true"], ["Example", "A specific case"], ["Point", "Close on it, in fewer words"]];
const shape = () => el("ol", { className: "shape" }, ...SHAPE.map(([b, t]) => el("li", {}, el("b", { textContent: b }), el("span", { textContent: t }))));

function before() {
  const past = store.get("scores", []).filter((s) => s.drill === "organize").slice(-5).reverse();
  return past.length
    ? [el("h2", { textContent: "Previous results" }), table(["Date", ["You", "num"], ["Claude", "num"]], past.map((s) => [`${dayName(s.date)}${withVoice(s) ? "" : ", words only"}`, [s.mine.toFixed(1), "num"], [s.claude.toFixed(1), "num"]]))]
    : [el("h2", { textContent: "Scoring criteria" }), stats([["Point", "Clear, stated early"], ["Reason", "Why it's true"], ["Example", "Specific and real"], ["Counterargument", "Addressed directly"], ["Delivery", "Pitch, pauses, emphasis"]]),
       el("p", { className: "note", textContent: "You assess your answer first. Claude then scores it and quotes your words as evidence." })];
}

function ask(q) {
  show(STEPS, 0, "Answer this question aloud", "Follow the four parts in order. One to two minutes is enough.", split([
    el("p", { className: "ask", textContent: q }), shape(),
    row(recorder("Record answer", async (r, blob) => {
      keep("Structured Response: answer", blob, q);
      const first = textOf(r);
      const waiting = split([review(r, blob)], [numbers(r, true)]);
      show(STEPS, 1, "Preparing a counterargument", "You will respond to it aloud.", waiting);
      const push = await pushback(q, first, written(q));
      if (!waiting.isConnected) return;
      show(STEPS, 1, "Respond to this objection aloud", "Grant anything fair in it and answer it in one or two sentences. Then return to your position.", split([
        el("p", { className: "note", textContent: q }), el("p", { className: "ask", textContent: push }),
        recorder("Record response", (r2, blob2) => {
          keep("Structured Response: counterargument", blob2);
          const second = textOf(r2), text = `First answer: ${first}\n\nObjection from Claude, not the speaker: ${push}\n\nResponse to the objection: ${second}`;
          log("Structured Response", q, text);
          judge({ steps: STEPS, at: 2, drill: "organize", question: q, text, spoken: `${first}\n${second}`, clips: [[r, blob, q], [r2, blob2, push]], parts: ORGANIZE,
            detail: () => [el("h2", { textContent: q }), review(r, blob), el("h2", { className: "later", textContent: push }), review(r2, blob2)],
            then: () => finishDrill("organize", btn("New question", () => ask(pick(q)), true)) });
        }, { least: 5 }),
        el("h2", { textContent: "Your first answer" }), review(r, blob)], [el("h2", { textContent: "Delivery" }), numbers(r, true)]));
    }, { least: MIN_WORDS }),
    btn("Change question", () => ask(pick(q)), true))], before()));
}
