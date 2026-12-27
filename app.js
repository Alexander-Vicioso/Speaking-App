import { $, el, store, takes, day, tick, BALL } from "./core/ui.js";
import { canAsk } from "./core/score.js";
import { clarity } from "./drills/clarity.js";
import { words } from "./drills/words.js";
import { stretch } from "./drills/stretch.js";
import { organize } from "./drills/organize.js";
import { talk, again } from "./drills/talk.js";
import "./drills/hearing.js";

// x and y are percentages of the court. Spots go around the arc, then to the free-throw line.
const DRILLS = [
  { id: "clarity", name: "Clarity", x: 16, y: 20, run: clarity },
  { id: "words", name: "Words", x: 17, y: 54, run: words },
  { id: "stretch", name: "Stretch and Cut", x: 34, y: 80, run: stretch },
  { id: "organize", name: "Organize It", x: 66, y: 80, run: organize },
  { id: "talk", name: "Talk", x: 83, y: 54, run: talk },
  { id: "again", name: "Say It Again", x: 84, y: 20, run: again },
  { id: "strong", name: "Strong Sentences", x: 50, y: 30, key: true },
];

function show() {
  const want = location.hash.slice(1), drill = DRILLS.find((d) => d.id === want && d.run);
  const page = drill ? "drill" : ["done", "hearing"].includes(want) ? want : "home";
  for (const p of ["home", "drill", "done", "hearing"]) $(p).hidden = p !== page;
  for (const a of document.querySelectorAll("nav a"))
    a.hash === `#${page}` || (a.hash === "#home" && drill) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  if (page === "home") drawCourt();
  if (page === "done") finish();
  if (drill) drill.run();
  scrollTo(0, 0);
}
addEventListener("hashchange", show);

function drawCourt() {
  const done = day().done, next = DRILLS.find((d) => d.run && !done.includes(d.id));
  document.querySelectorAll(".spot").forEach((s) => s.remove());
  for (const d of DRILLS) {
    const did = done.includes(d.id), now = d === next;
    const spot = el(d.run ? "a" : "div", { className: `spot ${did ? "done" : now ? "open" : ""} ${d.key ? "key" : ""}` },
      el("i", { innerHTML: did || now ? BALL : "" }), el("b", { textContent: d.name }), did ? "Done" : now ? "You're here" : d.run ? "" : "Opens Sunday");
    if (d.run) spot.href = `#${d.id}`;
    spot.style.left = `${d.x}%`;
    spot.style.top = `${d.y}%`;
    $("court").append(spot);
  }
  $("wrapUp").hidden = !done.length;
  $("wrapUp").textContent = next ? "Finish early" : "See today's report";
}

/* ---------- Daily report ---------- */
const PARTS = {
  point: ["Your point came late or stayed fuzzy.", "Give your point first in one real conversation today."],
  reason: ["Your reason was thin.", "Say \"because\" once today and finish the thought."],
  example: ["Your example was missing or vague.", "Back up one opinion today with something that really happened."],
  pushback: ["You lost your shape when pushed.", "When someone disagrees today, repeat their point before you answer."],
  track: ["You drifted off your point.", "Stop one story today as soon as the point is made."],
};
function finish() {
  const d = day(), scores = d.scores ?? [], n = d.done.length;
  if (n && !d.ended) { store.set("day", { ...d, ended: Date.now() }); tick(); }
  $("doneTitle").textContent = !n ? "No reps yet" : n >= 6 ? "That's the lap." : `${n} spot${n === 1 ? "" : "s"} done`;
  const claude = scores.filter((s) => s.claude), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  $("doneLine").textContent = !n ? "Take one from any spot and your report shows up here."
    : claude.length ? `Today's score is ${mean(claude.map((s) => s.claude)).toFixed(1)}. You gave yourself ${mean(claude.map((s) => s.mine)).toFixed(1)}. One day can't show whether you improved.`
    : "No scored answers today, so there's no number.";
  const totals = {};
  for (const s of claude) for (const [k, v] of Object.entries(s.parts)) (totals[k] ??= []).push(v);
  const low = Object.entries(totals).map(([k, v]) => [k, mean(v)]).sort((a, b) => a[1] - b[1])[0];
  $("fix").replaceChildren(...(low
    ? [el("h2", { textContent: "Your one fix" }), el("p", { textContent: `${PARTS[low[0]][0]} It averaged ${low[1].toFixed(1)}, your lowest today.` }),
       el("h2", { textContent: "One mission" }), el("p", { textContent: PARTS[low[0]][1] })]
    : [el("h2", { textContent: "Your one fix" }), el("p", { textContent: "This needs a scored answer from Organize It, Talk or Say It Again." })]));
  const copy = el("button", { textContent: "Copy my session" });
  copy.onclick = async () => {
    const text = [`SESSION ${d.date}`, `Drills: ${d.done.join(", ")}`, ...(d.log ?? []).map((l) => `\n${l.drill}. ${l.prompt}\n${l.text}`)].join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; } catch { copy.after(el("textarea", { value: text, readOnly: true })); }
  };
  $("playback").replaceChildren(...(takes.length
    ? takes.map((t) => el("div", {}, el("b", { textContent: t.name }), el("audio", { controls: true, src: URL.createObjectURL(t.blob) })))
    : [el("p", { textContent: "No recordings in this tab." })]), copy);
}

canAsk();
tick();
setInterval(tick, 1000);
show();
