// Talk: speak at your level. Refine and Restate: first version, find the point, say it in half the time.
import { el, store, keep, recorder, review, measure, open, step as show, row, btn, said, split, textOf, secs, finishDrill } from "../core/ui.js";
import { FREE_TOPICS } from "../content/library.js";
import { judge, log, TALK, MIN_WORDS } from "../core/score.js";
import { noticeOwned } from "./words.js";
import { pick } from "./organize.js";
import { story } from "./story.js";
import { levelUp as climb } from "../art/motion.js";

const LEVELS = [
  [30, "30 seconds", "One main point"],
  [60, "1 minute", "One point and a counterpoint"],
  [120, "2 minutes", "Two points"],
  [300, "5 minutes", "Three points"],
  [600, "10 minutes", "Three points, the other side, a closing line"],
];

const START = 2; // fluent speakers begin at two minutes
export const levelName = () => { const n = store.get("talkLevel", START); return `Level ${n + 1}: ${LEVELS[n][1]}`; };

export function talk() {
  const level = store.get("talkLevel", START), [length, name, shape] = LEVELS[level], steps = ["Topic", "Speak", "Review"];
  open("Extended Speaking", `Level ${level + 1} of 5. ${name}. ${shape}.`);
  const topic = el("input", { id: "topic", value: pick() });
  show(steps, 0, "", "", split([el("h2", { textContent: "Speak on a topic" }), el("p", { className: "dim", textContent: "Use the suggestion or enter your own." }),  el("label", { htmlFor: "topic", textContent: "Topic" }), topic,
    row(btn("Continue", () => go(topic.value.trim() || pick())), btn("Suggest another", () => { topic.value = pick(topic.value); }, true)),
      el("label", { htmlFor: "level", textContent: "Length" }), pickLevel()],
    [el("h2", { textContent: "Tell a story" }), el("p", { className: "dim", textContent: "Build a true story around one moment of change, then tell it in about two minutes. Stories are scored separately and don't affect your level." }), row(btn("Start a story", story, true))]));

  function pickLevel() {
    const list = el("select", { id: "level" }, ...LEVELS.map(([, n, s], i) => el("option", { value: i, textContent: `Level ${i + 1}: ${n}. ${s}.`, selected: i === level })));
    list.onchange = () => { store.set("talkLevel", Number(list.value)); talk(); };
    return list;
  }
  function go(q) {
    show(steps, 1, q, `${shape}. Target length: ${name}. If you lose your place, pause and continue.`, recorder("Start recording", (r, blob) => {
      keep("Extended Speaking", blob, q);
      const text = textOf(r), owned = noticeOwned(text);
      log(`Extended Speaking, level ${level + 1}`, q, text);
      judge({ steps, at: 2, drill: "talk", question: q, text, delivery: true, brief: `speak for about ${name}. ${shape}`, clips: [[r, blob]], parts: TALK, detail: () => [review(r, blob)], then: (score) => {
        const up = score !== null && levelUp(level, score);
        return el("div", {},
          el("div", { className: "facts" },
            el("div", {}, el("b", { textContent: secs(r.wait) }), "to first word"),
            el("div", {}, el("b", { textContent: measure(r).fillers.toFixed(1) }), "filler words per minute"),
            el("div", {}, el("b", { textContent: r.pauses.length }), "pauses over half a second")),
          owned.length ? el("p", { textContent: `Mastered, because you used it unprompted: ${owned.join(", ")}.` }) : "",
          up ? climb(level + 1, level + 2) : "",
          finishDrill("talk", btn("New topic", talk, true)));
      } });
    }, { aim: length, least: MIN_WORDS }));
  }
}

// Up a level after three talks at this one, once the latest is at or above your average there.
function levelUp(level, score) {
  const past = [...store.get("talks", []).filter((t) => t.level === level), { level, score }];
  store.set("talks", [...store.get("talks", []), { level, score }]);
  const average = past.reduce((a, t) => a + t.score, 0) / past.length;
  if (past.length < 3 || level >= LEVELS.length - 1 || score < average - 0.05) return false;
  store.set("talkLevel", level + 1);
  return true;
}

export function again() {
  const steps = ["Speak", "Identify", "Restate", "Review"];
  open("Refine and Restate", "Speak freely, identify your main point, then restate it in half the time.");
  const any = (not) => { const list = FREE_TOPICS.filter((x) => x !== not); return list[Math.floor(Math.random() * list.length)]; };
  const idea = el("p", { className: "ask", textContent: any() });
  show(steps, 0, "Speak freely for two minutes", "Use this subject or any other. Structure isn't needed yet.", idea, row(btn("Another subject", () => { idea.textContent = any(idea.textContent); }, true)), recorder("Start recording", (r, blob) => {
    keep("Refine and Restate: first version", blob);
    const text = textOf(r), half = Math.max(5, Math.round(r.length / 2));
    const point = el("input", { id: "point" });
    show(steps, 1, "Identify your main point", "Review the transcript, then write your main point in one sentence.", said(text),
      el("label", { htmlFor: "point", textContent: "Main point" }), point,
      row(btn("Continue", () => {
        if (!point.value.trim()) { point.focus(); return; }
        show(steps, 2, point.value.trim(), `Restate this idea in ${half} seconds, half the original time.`, recorder("Record restatement", (r2, blob2) => {
          keep("Refine and Restate: restatement", blob2);
          const second = textOf(r2);
          log("Refine and Restate", point.value.trim(), `First: ${text}\nSecond: ${second}`);
          judge({ steps, at: 3, drill: "again", question: point.value.trim(), text: second, delivery: true, brief: `restate this main point in ${half} seconds`, clips: [[r2, blob2]], parts: TALK, detail: () => [el("h2", { textContent: "Restatement" }), review(r2, blob2), el("h2", { className: "later", textContent: "First version" }), review(r, blob)], then: () => el("div", {},
            el("p", { textContent: `First version: ${secs(r.length)}. Restatement: ${secs(r2.length)}. ${r2.length <= half * 1.1 ? "You met the time target." : "The restatement was over the time target."}` }),
            finishDrill("again", btn("New subject", again, true))) });
        }, { aim: half, least: MIN_WORDS }));
      })));
  }, { aim: 120, least: 40 }));
}
