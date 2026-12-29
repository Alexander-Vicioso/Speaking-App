// Real Situations: rehearse a conversation turn by turn, then take one assignment into real life and report back.
import { el, store, today, dayName, keep, recorder, review, open, step as show, row, btn, field, table, textOf, split, finishDrill, markDone } from "../core/ui.js";
import { judge, reply, log } from "../core/score.js";
import { present, checkPresentation, presentationDue, lastPresented } from "./present.js";
import { noticeOwned } from "./words.js";

const STEPS = ["Prepare", "Practice", "Review", "Assignment"];
let list;
const load = () => (list ??= fetch(new URL("../content/scenarios.json", import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { list = null; console.warn(e); return []; }));
const good = (s) => el("ul", { className: "good" }, ...s.good.map((t) => el("li", { textContent: t })));

// The assignment waiting for a report, once a day has passed.
export const pending = () => { const m = store.get("mission", null); return m && m.date < today() ? m : null; };
export const waiting = () => pending() ?? presentationDue();

export async function real() {
  open("Real Situations");
  const all = await load();
  if (location.hash !== "#real") return;
  if (!all.length) { show([], 0, "The situations couldn't be loaded", "Check your connection, then try again.", row(btn("Try again", real))); return; }
  const talk = presentationDue();
  if (talk) return checkPresentation(talk, real);
  const m = pending(), about = m && all.find((s) => s.id === m.id);
  if (about) checkIn(m, about); else choose(all);
}

// The presentation run-through sits in the same list, above the situations it belongs with.
function runThrough() {
  const last = lastPresented();
  return table(["", "", "", ""], [[el("div", {}, el("b", { textContent: "Run through a presentation" }), el("small", { textContent: "Slow breathing, the whole talk without stopping, then a real listener." })), ["Any", "opt num"],
    [last ? `Given ${dayName(last)}` : store.get("presentation", null) ? "In progress" : "Not yet", "opt dim"], [btn("Open", () => present(real), true), "num"]]]).tBodies[0].rows[0];
}
function choose(all) {
  const past = store.get("situations", {}), used = store.get("used", {}), current = store.get("mission", null);
  const next = all.find((s) => !past[s.id] && s.level >= 2) ?? all.find((s) => !past[s.id]) ?? [...all].sort((a, b) => (past[a.id] < past[b.id] ? -1 : 1))[0];
  const groups = [...new Set(all.map((s) => s.group))];
  const pickFrom = (group) => {
    const some = all.filter((s) => !group || s.group === group), rows = table(["Situation", ["Level", "opt num"], ["Last practiced", "opt"], ["", "num"]], some.map((s) => [
      el("div", {}, el("b", { textContent: s.title }), el("small", { textContent: s === next ? `${s.trains} Suggested next.` : s.trains })), [s.level, "opt num"],
      [used[s.id] ? "Used in real life" : past[s.id] ? dayName(past[s.id]) : "Not yet", "opt dim"], [btn("Open", () => prepare(s), s !== next), "num"]]), "list modes");
    [...rows.tBodies[0].rows].forEach((r, i) => r.classList.toggle("now", some[i] === next));
    if (!group || group === "Work and school") rows.tBodies[0].prepend(runThrough());
    box.replaceChildren(rows);
  };
  const box = el("div"), filter = el("div", { className: "row filter" }, ...["All", ...groups].map((g, i) => {
    const b = btn(g, () => { filter.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); pickFrom(i ? g : ""); }, true);
    b.setAttribute("aria-pressed", String(!i));
    return b;
  }));
  const task = current && all.find((s) => s.id === current.id);
  show([], 0, "Choose a situation", "The suggested one is highlighted.", ...(task ? [assignment(task, current)] : []), filter, box);
  pickFrom("");
}
const assignment = (s, m) => el("section", { className: "tip" }, el("h2", { textContent: "Current assignment" }), el("p", { textContent: m.easy ? s.mission.easier : s.mission.do }), ...(m.plan ? [el("p", { className: "note", textContent: `Your plan: ${m.plan}` })] : []));

function prepare(s, harder = "") {
  const fields = s.prepare.map((q, i) => ({ q, input: field({ id: `prep-${i}` }) }));
  show(STEPS, 0, "Write a few notes", "A few words for each are enough. They stay on screen while you record.", split(
    [el("h2", { textContent: s.title }), el("p", { textContent: s.setup }), ...fields.flatMap((f) => [el("label", { htmlFor: f.input.id, textContent: f.q }), f.input]),
      row(btn("Begin", () => turn(s, 0, [], fields.map((f) => f.input.value.trim()).filter(Boolean), harder)), btn("Other situations", real, true))],
    [...(harder ? [el("h2", { textContent: "This time" }), el("p", { textContent: harder })] : []), el("h2", { textContent: "What good looks like" }), good(s), el("h2", { textContent: "Avoid" }), el("p", { textContent: s.avoid })]));
}

function turn(s, n, got, notes, harder, cue = s.turns[n].cue) {
  const t = s.turns[n], [, first, rest] = t.task.match(/^(.*?[.?!])(?:\s+(.*))?$/s) ?? [0, t.task, ""], live = el("div", {},
    el("p", { className: "note", textContent: s.setup }),
    ...(cue ? [el("p", { className: "ask", textContent: cue })] : []),
    ...(harder ? [el("p", { className: "tip", textContent: harder })] : []),
    ...(notes.length ? [el("ul", { className: "notes" }, ...notes.map((x) => el("li", { textContent: x })))] : []));
  show(STEPS, 1, first, `${rest ?? ""} Turn ${n + 1} of ${s.turns.length}.`.trim(), live, recorder("Record reply", async (r, blob) => {
    keep(`Real Situations: ${s.title}, turn ${n + 1}`, blob);
    const all = [...got, { cue, r, blob, text: textOf(r) }], next = s.turns[n + 1];
    if (!next) return rate(s, all, notes, harder);
    const waiting = el("p", { className: "dim", textContent: `Turn ${n + 2} of ${s.turns.length} is next.` });
    show(STEPS, 1, "Preparing the reply", "", waiting);
    const line = await reply(s, all, next);
    if (waiting.isConnected) turn(s, n + 1, all, notes, harder, line);
  }, { aim: t.seconds, read: live, least: 3 }));
}

function rate(s, got, notes, harder) {
  const text = got.map((g) => `${g.cue ? `Other person: ${g.cue}\n` : ""}Speaker: ${g.text}`).join("\n\n"), spoken = got.map((g) => g.text).join(" "), owned = noticeOwned(spoken);
  log("Real Situations", s.title, text);
  store.set("situations", { ...store.get("situations", {}), [s.id]: today() });
  judge({ steps: STEPS, at: 2, drill: "real", question: `${s.title}. ${s.setup}`, text, spoken, brief: `a real conversation in ${got.length} short turns. Score only the lines marked Speaker. Good looks like this, and skip anything that only a voice could show: ${s.good.join(" ")} A few plain sentences each turn are enough, and a claim, reason or example may arrive in any turn. What the speaker was told to do, turn by turn: ${s.turns.map((t, i) => `(${i + 1}) ${t.task}`).join(" ")} Never lower a part because they followed those instructions, such as stopping mid-sentence, drifting on purpose, asking instead of claiming, or keeping an answer very short. When a turn is meant to be a question, a clear and well-chosen question is what earns the score`, clips: got.map((g, i) => [g.r, g.blob, g.cue || s.turns[i].task]), parts: s.parts,
    detail: () => [el("h2", { textContent: "What good looks like" }), good(s), ...got.flatMap((g, i) => [el("h2", { className: "later", textContent: g.cue || `Turn ${i + 1}` }), review(g.r, g.blob)])],
    then: () => markDone("real") ?? el("div", {}, ...(owned.length ? [el("p", { textContent: `Mastered, because you used it unprompted: ${owned.join(", ")}.` })] : []),
      row(btn("Get your assignment", () => assign(s)), btn("Try the harder version", () => prepare(s, s.harder), true))) });
}

function assign(s) {
  const plan = field({ id: "plan", placeholder: "lunch with a friend tomorrow", maxLength: 80 });
  const take = (easy) => {
    store.set("mission", { id: s.id, date: today(), easy, plan: plan.value.trim() });
    show(STEPS, 4, "Assignment set", "The app will ask how it went the next day you practice.", assignment(s, store.get("mission", {})), finishDrill("real", btn("Another situation", real, true)));
  };
  show(STEPS, 3, "Use it in real life", "Practice transfers when you use it outside the app, soon after.", el("p", { className: "line", textContent: s.mission.do }),
    el("p", { className: "dim", textContent: `Easier version: ${s.mission.easier}` }), el("label", { htmlFor: "plan", textContent: "When could this come up? (optional)" }), plan,
    row(btn("Take the assignment", () => take(false)), btn("Take the easier version", () => take(true), true), btn("Skip", () => show(STEPS, 4, "No assignment this time", "Your current assignment, if you have one, stays as it is.", finishDrill("real", btn("Another situation", real, true))), true)));
}

/* ---------- How the last assignment went. It isn't scored and never breaks a streak. ---------- */
function checkIn(m, s) {
  const next = () => load().then(choose);
  const answers = [["Yes", () => did(true)], ["It never came up", () => missedIt(false)], ["I had the chance and didn't", () => missedIt(true)]];
  show([], 0, "How did your last assignment go?", "", el("p", { className: "line", textContent: m.easy ? s.mission.easier : s.mission.do }), ...(m.plan ? [el("p", { className: "note", textContent: `Your plan: ${m.plan}` })] : []),
    row(...answers.map(([t, f]) => btn(t, f, true))), row(btn("Remove this assignment", () => { store.set("mission", null); next(); }, true)));

  function did() {
    const q = el("p", { className: "ask", textContent: s.mission.ask });
    show([], 0, "Answer aloud in about 30 seconds", "It isn't scored.", q, recorder("Record answer", (r, blob) => {
      keep("Real Situations: check-in", blob);
      log("Real Situations, check-in", s.mission.ask, textOf(r));
      if (m.easy) store.set("mission", { id: s.id, date: today(), easy: false, plan: "" });
      else { store.set("mission", null); store.set("used", { ...store.get("used", {}), [s.id]: today() }); }
      show([], 0, m.easy ? "Now the full version" : "Used in real life", m.easy ? s.mission.do : `${s.title} is marked as used outside the app. Its harder version is there when you want it.`,
        row(btn("Choose a situation", next), ...(m.easy ? [] : [btn("Try the harder version", () => prepare(s, s.harder), true)])));
    }, { aim: 30, read: q }));
  }
  function missedIt(had) {
    const plan = field({ id: "plan", maxLength: 80 });
    show([], 0, had ? "Make it smaller and try again" : "Keep it ready", had ? "Hesitating is common the first time. This version takes less nerve." : "The assignment stays the same.",
      el("p", { className: "line", textContent: had || m.easy ? s.mission.easier : s.mission.do }), el("label", { htmlFor: "plan", textContent: "Who will you be with the next time it could come up, and when?" }), plan,
      row(btn("Save the plan", () => { store.set("mission", { id: s.id, date: today(), easy: had || m.easy, plan: plan.value.trim() }); next(); })));
  }
}
