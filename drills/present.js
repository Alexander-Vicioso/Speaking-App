// Presentation run-through, inside Real Situations: slow breathing, the whole talk without stopping, then the talk to a real person and a log of how it went.
import { el, store, today, dayName, keep, recorder, review, step as show, row, btn, field, said, table, textOf, mmss, finishDrill } from "../core/ui.js";
import { judge, log, TALK, MIN_WORDS } from "../core/score.js";
import { finishSentences } from "../core/finish.js";
import { noticeOwned } from "./words.js";

const STEPS = ["Prepare", "Breathe", "Present", "Review", "Real audience"];
const MINUTES = [1, 2, 3, 5, 8, 10, 15];
const saved = () => store.get("presentation", null);
// A presentation promised to a real person, once a day has passed.
export const presentationDue = () => { const p = saved(); return p?.who !== undefined && p.date < today() ? p : null; };
export const lastPresented = () => store.get("given", []).at(-1)?.date ?? null;

export function present(back) {
  const p = saved() ?? {}, given = store.get("given", []);
  const subject = field({ id: "talk-subject", value: p.subject ?? "", maxLength: 160 }), point = field({ id: "talk-point", value: p.point ?? "" }), cues = field({ id: "talk-cues", value: p.cues ?? "", rows: 3 });
  const length = el("select", { id: "talk-length" }, ...MINUTES.map((m) => el("option", { value: m, textContent: `${m} minute${m === 1 ? "" : "s"}`, selected: m === (p.minutes ?? 5) })));
  const label = (box, text) => [el("label", { htmlFor: box.id, textContent: text }), box];
  show(STEPS, 0, "Set up your presentation", "Use a real one if you have it. Write cues, not a script: a few words for each part.",
    ...(p.who !== undefined ? [el("section", { className: "tip" }, el("h2", { textContent: "Waiting for its real audience" }), el("p", { textContent: p.subject }), ...(p.who ? [el("p", { className: "note", textContent: `Your plan: ${p.who}` })] : []), row(btn("Log how it went", () => checkPresentation(p, back), true)))] : []),
    ...label(subject, "What is it about?"), ...label(point, "What should they remember?"), ...label(length, "How long is it?"), ...label(cues, "Cues, one on each line (optional)"),
    row(btn("Continue", () => {
      const empty = [subject, point].find((f) => !f.value.trim());
      if (empty) { empty.focus(); return; }
      const now = { subject: subject.value.trim(), point: point.value.trim(), cues: cues.value.trim(), minutes: Number(length.value) };
      // The same talk keeps its promise to a real person.
      store.set("presentation", p.who !== undefined && p.subject === now.subject ? { ...p, ...now } : now);
      breathe(now, back);
    }), btn("Other situations", back, true)),
    ...(given.length ? [el("h2", { className: "later", textContent: "Presentations you gave" }), history(given)] : []));
}
const history = (given) => table(["Presentation", "Point came back", ["Nerves by the end", "opt"]], [...given].reverse().slice(0, 8).map((g) => [
  el("div", {}, el("b", { textContent: g.subject }), el("small", { textContent: [dayName(g.date), g.who, g.change && `Change next time: ${g.change}`].filter(Boolean).join(". ") })), g.landed, [g.nerves, "opt"]]), "list");

/* ---------- Five minutes of slow breathing: four seconds each to breathe in, hold, breathe out and hold ---------- */
const PHASES = ["Breathe in", "Hold", "Breathe out", "Hold"], CALM = 300;
function breathe(p, back) {
  const go = () => speak(p, back);
  const phase = el("p", { className: "ask", textContent: PHASES[0] }), count = el("div", { className: "count", textContent: 4 }), left = el("p", { className: "dim" });
  const run = () => {
    const began = Date.now();
    show(STEPS, 1, "Breathe with the count for five minutes", "Easy breaths, not deep ones. Skip the holds if they feel tight, and breathe normally if you get lightheaded.", phase, count, left, row(btn("I'm ready to speak", () => { clearInterval(timer); go(); }, true)));
    const tick = () => {
      if (!count.isConnected || !count.offsetParent) return clearInterval(timer); // they left
      const s = Math.floor((Date.now() - began) / 1000);
      if (s >= CALM) { clearInterval(timer); return go(); }
      phase.textContent = PHASES[Math.floor(s / 4) % 4];
      count.textContent = 4 - (s % 4);
      left.textContent = `${mmss(CALM - s)} left`;
    };
    const timer = setInterval(tick, 200);
    tick();
  };
  show(STEPS, 1, "Settle your body first", "Breathe slowly for five minutes, then speak straight away.",
    el("p", { className: "note", textContent: "In one study of 66 students, five minutes of slow breathing before a speech prevented the rise in heart rate and anxiety that the others had. It was small, so judge it by how you feel." }),
    row(btn("Start breathing", run), btn("Skip to the presentation", go, true)));
}

/* ---------- The whole talk, once ---------- */
function speak(p, back) {
  const live = el("div", {}, el("p", { className: "ask", textContent: p.subject }), ...(p.cues ? [el("ul", { className: "notes" }, ...p.cues.split("\n").map((t) => t.trim()).filter(Boolean).map((t) => el("li", { textContent: t })))] : []));
  show(STEPS, 2, "Give the whole presentation, without stopping", "Stand up if you can. If you slip, pause and go on to the next part. Don't restart or apologize.", live, recorder("Start recording", (r, blob) => {
    keep("Presentation run-through", blob, p.subject);
    const text = textOf(r), owned = noticeOwned(text), aim = p.minutes * 60, off = r.length - aim;
    log("Real Situations, presentation", p.subject, `Point: ${p.point}\nTalk: ${text}`);
    judge({ steps: STEPS, at: 3, drill: "real", question: `A presentation about ${p.subject}. What the audience should remember: ${p.point}`, text, brief: `give a whole presentation of about ${p.minutes} minute${p.minutes === 1 ? "" : "s"} without stopping`, clips: [[r, blob, p.subject]], parts: TALK, detail: () => [review(r, blob)],
      more: () => [btn("Finish your sentences", () => finishSentences({ steps: STEPS, at: 3, r, blob, drill: "real" }), true)],
      then: () => el("div", {},
        el("div", { className: "facts" }, el("div", {}, el("b", { textContent: mmss(r.length) }), `of ${mmss(aim)} planned`),
          el("div", {}, el("b", { textContent: Math.abs(off) <= aim * 0.1 ? "On time" : mmss(Math.abs(off)) }), Math.abs(off) <= aim * 0.1 ? "within a tenth of your target" : off > 0 ? "over your target" : "under your target")),
        ...(owned.length ? [el("p", { textContent: `Mastered, because you used it unprompted: ${owned.join(", ")}.` })] : []),
        row(btn("Take it to a real person", () => audience(p, back)), btn("Run it again", () => speak(p, back), true))) });
  }, { aim: p.minutes * 60, read: live, least: MIN_WORDS }));
}

/* ---------- A real listener, and the log ---------- */
function audience(p, back) {
  const who = field({ id: "talk-who", value: p.who ?? "", placeholder: "my roommate, tomorrow after dinner", maxLength: 100 });
  const end = (title, hint) => show(STEPS, 4, title, hint, finishDrill("real", btn("Other situations", back, true)));
  show(STEPS, 4, "Give it to one real person", "Same talk, start to finish. Afterward, ask them to say your point back to you.", el("label", { htmlFor: "talk-who", textContent: "Who will hear it, and when?" }), who,
    row(btn("Save the plan", () => { store.set("presentation", { ...p, who: who.value.trim(), date: today() }); end("Your audience is set", "The app will ask how it went the next day you practice. You can also log it sooner, from Real Situations."); }),
      btn("I already gave it", () => landed({ ...p, who: who.value.trim() }, back), true), btn("Skip", () => end("Run-through done", "Your setup is saved, so you can come back to it."), true)));
}
export function checkPresentation(p, back) {
  show([], 0, "Did you give your presentation?", p.subject, ...(p.who ? [el("p", { className: "note", textContent: `Your plan: ${p.who}` })] : []),
    row(btn("Yes", () => landed(p, back), true), btn("Not yet", () => audience(p, back), true)), row(btn("Remove this plan", () => { store.set("presentation", null); back(); }, true)));
}
const pickOne = (names, then) => row(...names.map((t) => btn(t, () => then(t), true)));
function landed(p, back) {
  show(STEPS, 4, "Could they say your point back?", "Your point is below. Judge by what they said, not by how it felt.", said(p.point), pickOne(["Yes", "Partly", "No", "I didn't ask"], (a) => nerves(p, back, a)));
}
function nerves(p, back, landed) {
  show(STEPS, 4, "How were your nerves by the end?", "Compare the last minute with the first.", pickOne(["Calmer", "The same", "Worse", "Never nervous"], (a) => change(p, back, landed, a)));
}
function change(p, back, landed, nerves) {
  const box = field({ id: "talk-change", maxLength: 200 });
  show(STEPS, 4, "What will you change next time?", "One thing is enough. Leave it empty if nothing comes to mind.", el("label", { htmlFor: "talk-change", textContent: "One change" }), box, row(btn("Save", () => {
    const given = [...store.get("given", []), { date: today(), subject: p.subject, who: p.who ?? "", landed, nerves, change: box.value.trim() }].slice(-100);
    store.set("given", given);
    store.set("presentation", null);
    show(STEPS, 4, `${given.length} presentation${given.length === 1 ? "" : "s"} given to a real audience`, "It's in your log.", history(given), finishDrill("real", btn("Other situations", back, true)));
  })));
}
