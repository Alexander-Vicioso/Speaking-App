// Organize It: point, reason, example, point. Then it pushes back and you answer again.
import { el, keep, recorder, open, step as show, row, btn, said, textOf, finishDrill } from "../core/ui.js";
import { judge, pushback, log, ORGANIZE } from "../core/score.js";

// Questions only, never answers. The five monthly questions are left out so they stay a fair benchmark.
export const QUESTIONS = [
  "Is it better to be liked or respected?",
  "Should you tell a friend a truth they didn't ask for?",
  "What's something most people are wrong about?",
  "Does social media do more harm than good?",
  "What makes someone worth listening to?",
  "Is talent overrated?",
  "When is quitting the right move?",
  "Is a movie ever better than the book?",
  "What should everyone learn before they turn 20?",
  "Do people really change?",
  "Is it fair to judge someone by their friends?",
  "What's a rule you think should be broken?",
];
export const pick = (not) => { const q = QUESTIONS.filter((x) => x !== not); return q[Math.floor(Math.random() * q.length)]; };
const STEPS = ["Answer", "Pushback", "Score"];

export function organize() {
  open("Organize It", "Point, reason, example, point. Then hold your shape when it pushes back.");
  ask(pick());
}

function ask(q) {
  show(STEPS, 0, "Answer this", "Point, reason, example, point.", el("p", { className: "ask", textContent: q }),
    recorder("Answer", async (r, blob) => {
      keep("Organize It: answer", blob);
      const first = textOf(r);
      show(STEPS, 1, "Hold on", "Thinking of a pushback.", said(first));
      const push = await pushback(q, first);
      if (location.hash !== "#organize") return;
      show(STEPS, 1, "It pushes back", "Answer the objection, then land on your point again.", el("p", { className: "ask", textContent: push }),
        recorder("Answer back", (r2, blob2) => {
          keep("Organize It: pushback", blob2);
          const text = `${first}\n\nPushback: ${push}\n\n${textOf(r2)}`;
          log("Organize It", q, text);
          judge({ steps: STEPS, at: 2, drill: "organize", question: q, text, parts: ORGANIZE,
            then: () => finishDrill("organize", btn("Another question", () => ask(pick(q)), true)) });
        }), el("details", {}, el("summary", { textContent: "What you said first" }), said(first)));
    }), row(btn("Different question", () => ask(pick(q)), true)));
}
