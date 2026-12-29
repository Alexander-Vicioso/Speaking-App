// Talk: write your point, speak at your level, then say the point again from memory. Refine and Restate: first version, find the point, say it in half the time, then in half of that.
import { el, store, keep, recorder, review, measure, open, step as show, row, btn, field, said, split, textOf, wordsOf, secs, today, finishDrill } from "../core/ui.js";
import { FREE_TOPICS } from "../content/library.js";
import { judge, log, TALK, MIN_WORDS } from "../core/score.js";
import { finishSentences } from "../core/finish.js";
import { noticeOwned } from "./words.js";
import { pick } from "./organize.js";
import { story } from "./story.js";
import { levelUp as climb } from "../art/motion.js";

const LEVELS = [
  [30, "30 seconds", "One main point", "Nothing else is needed."],
  [60, "1 minute", "One point and a counterpoint", "Add one counterpoint."],
  [120, "2 minutes", "Two points", "Support it in two ways."],
  [300, "5 minutes", "Three points", "Support it in three ways."],
  [600, "10 minutes", "Three points, the other side, a closing line", "Support it in three ways, and answer the other side."],
];

const START = 2; // fluent speakers begin at two minutes
export const levelName = () => { const n = store.get("talkLevel", START); return `Level ${n + 1}: ${LEVELS[n][1]}`; };

export function talk() {
  const level = store.get("talkLevel", START), [length, name, shape, support] = LEVELS[level], steps = ["Topic", "Point", "Speak", "Recall", "Review"];
  open("Extended Speaking");
  const topic = field({ id: "topic", value: pick() });
  show(steps, 0, "Choose a topic or a story", `Use the suggested topic, or type over it. You are at level ${level + 1} of 5: ${name}.`, split([el("h2", { textContent: "Speak on a topic" }), el("label", { htmlFor: "topic", textContent: "Topic" }), topic,
    row(btn("Continue", () => go(topic.value.trim() || pick())), btn("Suggest another", () => { topic.value = pick(topic.value); }, true)),
      el("label", { htmlFor: "level", textContent: "Length" }), pickLevel()],
    [el("h2", { textContent: "Tell a story" }), el("p", { className: "dim", textContent: "Build a true story around one moment of change, then tell it in about two minutes. Stories are scored separately and don't affect your level." }), row(btn("Start a story", story, true))]));

  function pickLevel() {
    const list = el("select", { id: "level" }, ...LEVELS.map(([, n, s], i) => el("option", { value: i, textContent: `Level ${i + 1}: ${n}. ${s}.`, selected: i === level })));
    list.onchange = () => { store.set("talkLevel", Number(list.value)); talk(); };
    return list;
  }
  // The point is written first, hidden for the whole talk, then said again from memory before anything is shown.
  function go(q) {
    const point = field({ id: "point" });
    show(steps, 1, "Write your point in one sentence", "What should a listener remember? It will be hidden while you talk.", el("p", { className: "ask", textContent: q }),
      el("label", { htmlFor: "point", textContent: "Your point" }), point,
      row(btn("Continue", () => { if (!point.value.trim()) { point.focus(); return; } speak(q, point.value.trim()); }), btn("Another topic", talk, true)));
    point.focus({ preventScroll: true });
  }
  function speak(q, point) {
    const peek = btn("Show my point", () => { const on = !card.hidden; card.hidden = on; peek.textContent = on ? "Show my point" : "Hide my point"; }, true), card = said(point);
    card.hidden = true;
    show(steps, 2, `Speak for ${name}, point first`, `Open with your point and close on it. ${support} If you lose your place, pause and continue.`, el("p", { className: "ask", textContent: q }), row(peek), card, recorder("Start recording", (r, blob) => {
      keep("Extended Speaking", blob, q);
      recall(q, point, r, blob);
    }, { aim: length, least: MIN_WORDS, onStart: () => { card.hidden = true; peek.textContent = "Show my point"; } }));
  }
  function recall(q, point, r, blob) {
    show(steps, 3, "Say your point again from memory", "One sentence. Don't look anything up.", el("p", { className: "ask", textContent: q }),
      recorder("Record your point", (r2, blob2) => { keep("Extended Speaking: point from memory", blob2, q); compare(q, point, r, blob, textOf(r2), blob2); }, { aim: 15, least: 3, track: false }),
      row(btn("I can't remember it", () => compare(q, point, r, blob, ""), true)));
  }
  function compare(q, point, r, blob, memory, blob2) {
    const words = wordsOf(textOf(r)), opening = words.slice(0, 30).join(" ") + (words.length > 30 ? " …" : "");
    const three = el("div", { className: "three" }, ...[["You wrote", point], ["You opened with", opening], ["You said from memory", memory || "Nothing came back this time."]].map(([a, b]) => el("div", {}, el("h2", { textContent: a }), el("p", { className: "line", textContent: b }))));
    if (blob2) three.lastElementChild.append(el("audio", { controls: true, src: URL.createObjectURL(blob2) }));
    const choose = (held) => { store.set("points", [...store.get("points", []), { date: today(), held }].slice(-200)); rate(q, point, r, blob, memory, held); };
    if (!memory) return show(steps, 3, "This is the point you lost", "Read it beside how you opened, then continue.", three, row(btn("Continue", () => choose("lost"))));
    show(steps, 3, "Did your point hold?", "Compare the three, then choose what is true.", three,
      row(...[["All three match", "yes"], ["I opened with something else", "opening"], ["My point changed", "changed"]].map(([t, k]) => btn(t, () => choose(k), true))));
  }
  function rate(q, point, r, blob, memory, held) {
    const text = textOf(r), owned = noticeOwned(text);
    log(`Extended Speaking, level ${level + 1}`, q, `Point written first: ${point}\nTalk: ${text}\nPoint from memory: ${memory || "not remembered"}`);
    judge({ steps, at: 4, drill: "talk", question: q, text, brief: `speak for about ${name}. ${shape}`, clips: [[r, blob]], parts: TALK, detail: () => [review(r, blob)], more: () => [btn("Finish your sentences", () => finishSentences({ steps, at: 4, r, blob, drill: "talk" }), true)], then: (total, score) => { // levels compare the words, which every score has
      const up = total !== null && levelUp(level, score), last = store.get("points", []).slice(-5), kept = last.filter((p) => p.held === "yes").length;
      return el("div", {},
        el("div", { className: "facts" },
          el("div", {}, el("b", { textContent: secs(r.wait) }), "to first word"),
          el("div", {}, el("b", { textContent: Math.round(measure(r).pace) }), "words per minute"),
          el("div", {}, el("b", { textContent: r.pauses.length }), "pauses over half a second"),
          el("div", {}, el("b", { textContent: last.length > 1 ? `${kept} of ${last.length}` : held === "yes" ? "Yes" : "No" }), last.length > 1 ? "recent talks where your point held" : "point held from start to finish")),
        owned.length ? el("p", { textContent: `Mastered, because you used it unprompted: ${owned.join(", ")}.` }) : "",
        up ? climb(level + 1, level + 2) : "",
        finishDrill("talk", btn("New topic", talk, true)));
    } });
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
  const steps = ["Speak", "Identify", "Restate", "Shorten", "Review"];
  open("Refine and Restate");
  const any = (not) => { const list = FREE_TOPICS.filter((x) => x !== not); return list[Math.floor(Math.random() * list.length)]; };
  const idea = el("p", { className: "ask", textContent: any() });
  show(steps, 0, "Speak freely for two minutes", "Use this subject or any other. Structure isn't needed yet.", idea, row(btn("Another subject", () => { idea.textContent = any(idea.textContent); }, true)), recorder("Start recording", (r, blob) => {
    keep("Refine and Restate: first version", blob);
    const text = textOf(r), half = Math.max(5, Math.round(r.length / 2));
    const point = field({ id: "point" });
    show(steps, 1, "Write your main point in one sentence", "What you said is under the box.",
      el("label", { htmlFor: "point", textContent: "Main point" }), point,
      row(btn("Continue", () => {
        if (!point.value.trim()) { point.focus(); return; }
        show(steps, 2, `Say it again in ${half} seconds`, "That is half the original time. Open with your main point.", el("p", { className: "ask", textContent: point.value.trim() }), recorder("Record restatement", (r2, blob2) => {
          keep("Refine and Restate: restatement", blob2);
          shorten({ point: point.value.trim(), half, subject: idea.textContent, first: [r, blob], second: [r2, blob2] });
        }, { aim: half, least: MIN_WORDS }));
      })), el("h2", { textContent: "What you said" }), said(text));
  }, { aim: 120, least: 40 }));

  // The third round is half as long again. The second one is scored, as it always was, because so few seconds rarely hold a reason and an example.
  function shorten({ point, half, subject, first: [r, blob], second: [r2, blob2] }) {
    const aim = Math.max(4, Math.round(Math.min(half, r2.length) / 2));
    show(steps, 3, `Now say it in ${aim} seconds`, "Same idea, half the time again. Keep the point and the one thing that proves it.", el("p", { className: "ask", textContent: point }), recorder("Record shortest version", (r3, blob3) => {
      keep("Refine and Restate: shortest version", blob3);
      const second = textOf(r2), third = textOf(r3), shorter = r2.length < r.length && r3.length < r2.length;
      log("Refine and Restate", point, `First: ${textOf(r)}\nSecond: ${second}\nThird: ${third}`);
      judge({ steps, at: 4, drill: "again", question: point, text: second, brief: `restate this main point in ${half} seconds`, clips: [[r2, blob2]], heard: [[r, blob, subject], [r2, blob2], [r3, blob3]], parts: TALK,
        detail: () => [el("h2", { textContent: "Second version, the one scored" }), review(r2, blob2), el("h2", { className: "later", textContent: "Shortest version" }), review(r3, blob3), el("h2", { className: "later", textContent: "First version" }), review(r, blob)],
        then: () => el("div", {},
          el("div", { className: "facts" }, ...[["first version", r], [`second, aiming for ${half}s`, r2], [`third, aiming for ${aim}s`, r3]].map(([t, x]) => el("div", {}, el("b", { textContent: secs(x.length) }), t))),
          el("p", { textContent: shorter ? "Each version was shorter than the last. Listen for what survived all three: that is your point." : "Not every version was shorter than the last. Next time, cut a whole part instead of talking faster." }),
          finishDrill("again", btn("New subject", again, true))) });
    }, { aim, least: 5 }));
  }
}
