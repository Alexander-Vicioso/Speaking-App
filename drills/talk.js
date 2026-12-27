// Talk: speak at your level. Say It Again: ramble, find the point, say it in half the time.
import { el, store, keep, recorder, open, step as show, row, btn, said, textOf, secs, finishDrill } from "../core/ui.js";
import { judge, log, TALK } from "../core/score.js";
import { noticeOwned } from "./words.js";
import { pick } from "./organize.js";

const LEVELS = [
  [30, "30 seconds", "One point"],
  [60, "1 minute", "One point and a counterpoint"],
  [120, "2 minutes", "Two points"],
  [300, "5 minutes", "Three points"],
  [600, "10 minutes", "Three points, the other side, a closing line"],
];

export function talk() {
  const level = store.get("talkLevel", 0), [length, name, shape] = LEVELS[level], steps = ["Topic", "Talk", "Score"];
  open("Talk", `Level ${level + 1} of 5. ${name}. ${shape}.`);
  const topic = el("input", { id: "topic", value: pick() });
  show(steps, 0, "What are you talking about?", "Use this one or type your own.", el("label", { htmlFor: "topic", textContent: "Topic" }), topic,
    row(btn("Use this", () => go(topic.value.trim() || pick())), btn("Give me another", () => { topic.value = pick(topic.value); }, true)));

  function go(q) {
    show(steps, 1, q, `${shape}. Aim for ${name}. If you freeze, stay quiet and keep going.`, recorder("Start talking", (r, blob) => {
      keep("Talk", blob);
      const text = textOf(r), owned = noticeOwned(text), minutes = Math.max(r.length / 60, 0.1);
      log(`Talk, level ${level + 1}`, q, text);
      judge({ steps, at: 2, drill: "talk", question: q, text, parts: TALK, then: (score) => {
        const up = score !== null && levelUp(level, score);
        return el("div", {},
          el("div", { className: "facts" },
            el("div", {}, el("b", { textContent: secs(r.wait) }), "before you started"),
            el("div", {}, el("b", { textContent: (r.ums.length / minutes).toFixed(1) }), "ums a minute"),
            el("div", {}, el("b", { textContent: r.pauses.length }), "pauses over half a second")),
          owned.length ? el("p", { textContent: `Owned now, because it came out on its own: ${owned.join(", ")}.` }) : "",
          up ? el("p", { className: "verdict", textContent: `You move up to level ${level + 2}.` }) : "",
          finishDrill("talk", btn("Talk again", talk, true)));
      } });
    }, length));
  }
}

// Up a level after three talks in a row at your average or better.
function levelUp(level, score) {
  const past = [...store.get("talks", []).filter((t) => t.level === level), { level, score }];
  store.set("talks", [...store.get("talks", []), { level, score }]);
  const average = past.reduce((a, t) => a + t.score, 0) / past.length;
  if (past.length < 3 || level >= LEVELS.length - 1 || !past.slice(-3).every((t) => t.score >= average - 0.05)) return false;
  store.set("talkLevel", level + 1);
  return true;
}

export function again() {
  const steps = ["Ramble", "Find it", "Again", "Score"];
  open("Say It Again", "Ramble first. Then find your point and say it in half the time.");
  show(steps, 0, "Ramble for two minutes", "Anything on your mind. Don't organize it yet.", recorder("Start rambling", (r, blob) => {
    keep("Say It Again: ramble", blob);
    const text = textOf(r), half = Math.max(5, Math.round(r.length / 2));
    const point = el("input", { id: "point" });
    show(steps, 1, "What was your point?", "Read it back. Type the one sentence you were trying to say.", said(text),
      el("label", { htmlFor: "point", textContent: "My point was" }), point,
      row(btn("Say it again", () => {
        if (!point.value.trim()) { point.focus(); return; }
        show(steps, 2, point.value.trim(), `Same idea, half the time. You have ${half} seconds.`, recorder("Say it again", (r2, blob2) => {
          keep("Say It Again: second time", blob2);
          const second = textOf(r2);
          log("Say It Again", point.value.trim(), `First: ${text}\nSecond: ${second}`);
          judge({ steps, at: 3, drill: "again", question: point.value.trim(), text: second, parts: TALK, then: () => el("div", {},
            el("p", { textContent: `${secs(r.length)} the first time, ${secs(r2.length)} the second. ${r2.length <= half * 1.1 ? "You hit half." : "Still over half."}` }),
            finishDrill("again", btn("Ramble again", again, true))) });
        }, half));
      })));
  }, 120));
}
