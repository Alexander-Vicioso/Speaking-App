// What brings a person back: practice days, a goal they chose, and personal bests. Nothing here changes a score.
import { el, store, day, today, btn, row, counted } from "./ui.js";

const iso = (d) => d.toLocaleDateString("en-CA");
const ago = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return iso(d); };

// Practice from before days were saved.
if (!store.get("days", null)) {
  const old = {};
  for (const m of store.get("measures", [])) old[m.date] ??= 1;
  if (day().done.length) old[today()] = day().done.length;
  store.set("days", old);
}
const days = () => store.get("days", {});

// Practice days in a row. Two missed days in any seven count as rest, because one missed day shouldn't erase the work.
export function streak() {
  const have = days(), missed = [];
  let count = 0, n = have[today()] ? 0 : 1;
  const first = Object.keys(have).sort()[0] ?? today();
  for (; ago(n) >= first; n++) {
    if (have[ago(n)]) { count++; continue; }
    missed.push(n);
    if (missed.filter((m) => n - m < 7).length > 2) break;
  }
  return count;
}
export function best() {
  const now = Math.max(streak(), store.get("bestStreak", 0));
  store.set("bestStreak", now);
  return now;
}
const some = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// One honest sentence about where things stand.
export function standing() {
  const have = days(), n = streak(), total = Object.keys(have).length;
  if (!total) return "One exercise today starts your record.";
  if (have[today()]) return n > 1 ? `Your streak is ${some(n, "practice day")}, including today.` : "Today counts. Return tomorrow to extend it to two.";
  if (have[ago(1)]) return `Your streak is ${some(n, "practice day")}. One exercise today adds another.`;
  if (n) return `Welcome back. Your ${n}-day streak is safe, and one exercise continues it.`;
  return `Welcome back. You have practiced on ${some(total, "day")}, and that work still counts. Start with one exercise.`;
}

// This week, Monday to Sunday.
export function week() {
  const have = days(), now = new Date(), back = (now.getDay() + 6) % 7;
  return el("ol", { className: "week" }, ...["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name, i) => {
    const date = ago(back - i), li = el("li", { className: have[date] ? "hit" : "" }, el("i"), name);
    if (date === today()) li.setAttribute("aria-current", "date");
    li.title = have[date] ? some(have[date], "exercise") : "No practice";
    return li;
  }));
}

/* ---------- A goal, and an if-then plan for when ---------- */
// It stays out of the way until there are a few practice days to build on, and "Not now" puts it off for a week.
const READY = 3;
export function goal(redraw) {
  const g = store.get("goal", null), wait = store.get("goalLater", "");
  if (!g && (Object.keys(days()).length < READY || today() < wait)) return [];
  const box = el("section", { className: "goal" });
  const form = () => {
    let want = g?.days ?? 7;
    const cue = el("input", { id: "cue", value: g?.cue ?? "", placeholder: "dinner", maxLength: 40 });
    const picks = [3, 7, 14, 30].map((n) => {
      const b = btn(`${n} days`, () => { want = n; picks.forEach((p) => p.setAttribute("aria-pressed", String(p === b))); }, true);
      b.setAttribute("aria-pressed", String(n === want));
      return b;
    });
    box.replaceChildren(el("div", {}, el("h2", { textContent: g ? "Change your goal" : `You have practiced on ${some(Object.keys(days()).length, "day")}. Ready for a goal?` }), el("p", { className: "dim", textContent: "Choose how many days you will practice. One exercise is enough for a day to count." }), el("div", { className: "row" }, ...picks)),
      el("div", {}, el("label", { htmlFor: "cue", textContent: "I will practice right after" }), cue, row(btn("Commit to this goal", () => {
        store.set("goal", { days: want, cue: cue.value.trim(), since: today() });
        redraw();
      }), btn(g ? "Cancel" : "Not now", () => { if (!g) store.set("goalLater", ago(-7)); redraw(); }, true))));
  };
  if (!g) { form(); return [box]; }
  const hit = Object.keys(days()).filter((d) => d >= g.since).length, reached = hit >= g.days, bar = el("i");
  bar.style.width = `${Math.min(1, hit / g.days) * 100}%`;
  box.replaceChildren(el("div", {}, el("h2", { textContent: reached ? `Goal reached: ${g.days} practice days` : `${hit} of ${g.days} practice days` }), el("div", { className: "meter" }, bar)),
    el("div", {}, el("p", { textContent: reached ? "You did what you said you would. Choose the next goal." : g.cue ? `Your plan: right after ${g.cue}, do one exercise.` : "Add a time to your plan. A specific cue makes it easier to follow through." }), btn(reached ? "Set the next goal" : "Change goal", form, !reached)));
  return [box];
}

/* ---------- Personal bests, from the numbers already measured ---------- */
const KINDS = [["fillers", -1, "filler words per minute", 1], ["mid", -1, "pauses mid-sentence", 0]];
export function record(id) {
  const all = store.get("measures", []).filter((m) => m.drill === id && m.words >= 20), last = all.at(-1), before = all.slice(0, -1);
  if (!last || last.date !== today() || before.length < 2 || id === "clarity") return "";
  for (const [k, way, name, digits] of KINDS) {
    const past = k === "fillers" ? counted(before) : before;
    if (past.length < 2) continue;
    const old = way < 0 ? Math.min(...past.map((m) => m[k])) : Math.max(...past.map((m) => m[k]));
    if (last[k].toFixed(digits) !== old.toFixed(digits) && (last[k] - old) * way > 0) return `Personal best: ${last[k].toFixed(digits)} ${name}. Your previous best was ${old.toFixed(digits)}.`;
  }
  return "";
}
