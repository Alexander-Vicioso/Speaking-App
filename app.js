import { $, el, recording, store, takes, day, dayName, table, tick, hooks } from "./core/ui.js";
import { art, hero } from "./core/art.js";
import { icon } from "./art/icons.js";
import { finish as ring } from "./art/motion.js";
import { standing, week as weekRow, goal, record, best } from "./core/progress.js";
import { isNew, brief, openGuide, homeGuide, guidePage } from "./core/guide.js";
import { canAsk, lowest } from "./core/score.js";
import { clarity, suggestedMode } from "./drills/clarity.js";
import { words, LEVELS } from "./drills/words.js";
import { stretch } from "./drills/stretch.js";
import { organize, questionFor } from "./drills/organize.js";
import { talk, again, levelName } from "./drills/talk.js";
import { real, pending } from "./drills/real.js";
import { strong, nextTechnique } from "./drills/strong.js";
import { progressPage, FREE } from "./drills/progress.js";
import "./drills/hearing.js";

const DRILLS = [
  { id: "clarity", name: "Articulation", what: "Control clarity, stress and pace", run: clarity },
  { id: "words", name: "Vocabulary", what: "Define a word, then use it naturally", run: words },
  { id: "stretch", name: "Expand and Condense", what: "Develop one idea, then reduce it", run: stretch },
  { id: "organize", name: "Structured Response", what: "Build an argument and defend it", run: organize },
  { id: "real", name: "Real Situations", what: "Rehearse a conversation, then have it", run: real },
  { id: "talk", name: "Extended Speaking", what: "Sustain one idea at your level's length", run: talk },
  { id: "again", name: "Refine and Restate", what: "Find your main point and restate it", run: again },
  { id: "strong", name: "Strong Sentences", what: "Learn a sentence structure and make it yours", run: strong },
];
// Three exercises make a full session of about 15 minutes: a warm-up, one longer answer and one skill. The rest are optional.
const MAIN = ["organize", "real", "talk", "again"], SKILL = ["words", "stretch", "words", "strong"];
function plan() {
  const d = day(), n = Math.floor(new Date().setHours(12) / 864e5) % 4;
  if (!d.plan) { d.plan = ["clarity", pending() ? "real" : MAIN[n], SKILL[n]]; store.set("day", d); }
  return d.plan.map((id) => DRILLS.find((x) => x.id === id));
}
const nameOf = (id) => DRILLS.find((d) => d.id === id)?.name ?? id;

function show() {
  // Going Back must not end a recording: stay here until Stop is chosen.
  if (recording.at !== null) { if (location.hash !== recording.at) history.pushState(null, "", recording.at || location.pathname + location.search); return; }
  const want = location.hash.slice(1), drill = DRILLS.find((d) => d.id === want);
  document.body.dataset.drill = drill?.id ?? "";
  const page = drill ? "drill" : ["done", "progress", "guide", "hearing"].includes(want) ? want : "home";
  for (const p of ["home", "drill", "done", "progress", "guide", "hearing"]) $(p).hidden = p !== page;
  if (page === "home") drawHome();
  if (page === "done") finish();
  if (page === "progress") progressPage();
  if (page === "guide") guidePage(DRILLS);
  $("help").close();
  if (drill) {
    const fresh = isNew(drill.id);
    $("helpButton").hidden = fresh;
    $("helpButton").onclick = () => openGuide(drill.id, drill.name);
    if (fresh) brief(drill.id, drill.name, () => { $("helpButton").hidden = false; drill.run(); });
    else drill.run();
  }
  drawNav(drill?.id ?? page);
  scrollTo(0, 0);
}
addEventListener("hashchange", show);

function drawNav(at) {
  const done = day().done, link = (id, name, note = "") => {
    const a = el("a", { href: `#${id}` }, icon(id), name, el("span", { textContent: note }));
    a.dataset.drill = id;
    if (id === at) a.setAttribute("aria-current", "page");
    return a;
  };
  $("nav").replaceChildren(link("home", "Today"), el("h3", { textContent: "Exercises" }),
    ...DRILLS.map((d) => link(d.id, d.name, done.includes(d.id) ? "Done" : "")),
    el("h3", { textContent: "Tools" }), link("done", "Daily report"), link("progress", "Progress"), link("guide", "How it works"), link("hearing", "Accuracy check"));
  const here = $("nav").querySelector("[aria-current]"); // on a phone the menu scrolls sideways
  if (here) $("nav").scrollLeft = here.offsetLeft - $("nav").offsetLeft - 16;
}

/* ---------- After each exercise: what you did, what it adds up to, and the next step ---------- */
const minutes = (id) => ({ clarity: "3 min", words: "8 min", stretch: "4 min", organize: "6 min", real: "6 min", talk: "5 min", again: "6 min", strong: "5 min" })[id];
hooks.finished = (id, first, more) => {
  const d = day(), today = plan(), next = today.find((x) => !d.done.includes(x.id)), top = record(id), count = today.filter((x) => d.done.includes(x.id)).length;
  const dots = el("ol", { className: "track7" }, ...today.map((x) => {
    const li = el("li", { className: d.done.includes(x.id) ? (x.id === id && first ? "hit new" : "hit") : "", title: x.name });
    li.dataset.drill = x.id;
    return li;
  }));
  drawNav(location.hash.slice(1) || "home");
  return el("section", { className: "finish" }, dots, el("h2", { textContent: next ? `${nameOf(id)} complete. ${today.some((x) => x.id === id) ? `${count} of ${today.length} in today's session.` : "This one was extra practice."}` : today.some((x) => x.id === id) ? "Today's session is complete." : `${nameOf(id)} complete, beyond today's session.` }),
    ...(top ? [el("p", { className: "best", textContent: top })] : []), el("p", { className: "dim", textContent: standing() }),
    el("div", { className: "row" }, el("a", { className: "go", href: next ? `#${next.id}` : "#done", textContent: next ? `Next: ${next.name}, ${minutes(next.id)}` : "View report" }), ...more, el("a", { className: "go quiet", href: "#home", textContent: "Finish here" })));
};

/* ---------- Today ---------- */
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
function drawHome() {
  const today = plan(), d = day(), next = today.find((x) => !d.done.includes(x.id));
  const all = store.get("measures", []).filter((m) => FREE.includes(m.drill)), scores = store.get("scores", []);
  const left = today.filter((x) => !d.done.includes(x.id)).length;
  $("date").textContent = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  $("headline").textContent = !next ? "Session complete." : left < today.length ? `${left} exercise${left === 1 ? "" : "s"} left today.` : "Turn a crowded thought into a clear sentence.";
  $("homeLine").textContent = standing();
  if (!$("heroArt").firstChild) $("heroArt").append(hero());
  $("week").replaceChildren(weekRow());
  $("goal").replaceChildren(goal(drawHome));
  homeGuide();
  $("numbers").hidden = !all.length; // nothing to show before the first recording
  $("homeGo").replaceChildren(...(next ? [el("a", { className: "go big", href: `#${next.id}`, textContent: `${d.done.length ? "Continue" : "Start"}: ${next.name}, ${minutes(next.id)}` })] : []),
    ...(d.done.length ? [el("a", { className: `go ${next ? "quiet" : "big"}`, href: "#done", textContent: next ? "End session" : "View report" })] : []));

  const due = Object.values(store.get("cards", {})).filter((c) => !c.known && c.due <= d.date).length;
  const teaser = { clarity: `Today: ${suggestedMode()[1]}`, words: due ? `${due} word${due === 1 ? "" : "s"} ready for review` : "New words are ready", stretch: "One opinion, four lengths",
    organize: questionFor(), real: pending() ? "How did your assignment go?" : "Say it here before you say it there", talk: levelName(), again: "Two minutes, then one", strong: `Next: ${nextTechnique().name}` };
  const card = (x) => {
    const done = d.done.includes(x.id), score = scores.findLast((s) => s.drill === x.id)?.claude;
    const a = el("a", { href: `#${x.id}`, className: done ? "done" : x === next ? "next" : "" }, art(x.id), el("b", { textContent: x.name }), el("span", { className: "tease", textContent: teaser[x.id] }),
      el("small", { textContent: [done ? "Done today" : x === next ? `Next, ${minutes(x.id)}` : minutes(x.id), score ? `last score ${score.toFixed(1)}` : ""].filter(Boolean).join(", ") }));
    a.dataset.drill = x.id;
    return a;
  };
  $("session").replaceChildren(...today.map(card));
  $("more").replaceChildren(...DRILLS.filter((x) => !today.includes(x)).map(card));
  const past = scores.filter((s) => s.date < d.date), low = lowest(past.filter((s) => s.date === past.at(-1).date));
  $("focus").hidden = !low;
  if (low) $("focus").replaceChildren(el("h2", { textContent: `Focus: ${low.name}` }), el("p", { textContent: `${low.problem} It scored ${low.score.toFixed(1)} on ${dayName(past.at(-1).date)}.` }), el("p", { className: "dim", textContent: low.assignment }));

  const since = new Date(); since.setDate(since.getDate() - 6);
  const week = all.filter((m) => m.date >= since.toLocaleDateString("en-CA")), now = all.filter((m) => m.date === d.date);
  const put = (list, f) => (list.length ? f(list) : "–"), pick = (k, n = 1, unit = "") => (l) => mean(l.map((m) => m[k])).toFixed(n) + unit;
  const spread = (l) => `${Math.min(...l.map((m) => m.short ?? 1))} to ${Math.max(...l.map((m) => m.long))} words`;
  const have = store.get("cards", {}), levels = Object.values(have).filter((c) => !c.known);
  $("measures").replaceChildren(...table(["Average per recording", ["Today", "num"], ["Last 7 days", "num"], ["Goal", "opt"]], [
    ["Time to first word", pick("wait", 1, "s"), "Lower"], ["Pauses mid-sentence", pick("mid"), "Fewer"], ["Pauses between sentences", pick("between"), "Maintain"],
    ["Filler words per minute", pick("fillers"), "Fewer"], ["Words per minute", pick("pace", 0), "For reference"], ["Sentence length range", spread, "Wider"],
  ].map(([name, f, want]) => [name, [put(now, f), "num"], [put(week, f), "num"], [want, "opt dim"]])).childNodes);

  const about = ["seen once", "can define it", "used in an exercise", "used unprompted"];
  $("wordStats").replaceChildren(...LEVELS.map((n, i) => el("div", {}, el("dt", {}, n, el("small", { textContent: about[i] })), el("dd", { textContent: levels.filter((c) => c.level === i).length }))),
    el("div", {}, el("dt", { textContent: "Due for review" }), el("dd", { textContent: levels.filter((c) => c.due <= d.date).length })));
  const recent = scores.slice(-6).reverse();
  $("scores").replaceChildren(recent.length
    ? table(["Exercise", ["You", "num"], ["Claude", "num"]], recent.map((s) => [el("div", {}, nameOf(s.drill), el("small", { textContent: dayName(s.date) })), [s.mine.toFixed(1), "num"], [s.claude.toFixed(1), "num"]]))
    : el("p", { className: "dim", textContent: "No scores yet. Your own score and Claude's appear here after a scored exercise." }));
}

/* ---------- Daily report ---------- */
function finish() {
  const d = day(), scores = d.scores ?? [], n = d.done.length;
  const session = plan(), did = session.filter((x) => d.done.includes(x.id)).length;
  $("doneArt").replaceChildren(ring({ done: did, total: session.length, minutes: d.started ? Math.round(((d.ended ?? Date.now()) - d.started) / 60000) : 0 }));
  $("tally").replaceChildren(el("p", { className: "ask", textContent: standing() }), weekRow(), el("p", { className: "dim", textContent: `Longest streak: ${best()} day${best() === 1 ? "" : "s"}.` }),
    el("h2", { textContent: "Tomorrow's question" }), el("p", { className: "line", textContent: questionFor(1) }));
  if (n && !d.ended) { store.set("day", { ...d, ended: Date.now() }); tick(); }
  $("doneTitle").textContent = !n ? "No exercises completed" : `${n} exercise${n === 1 ? "" : "s"} complete`;
  const claude = scores.filter((s) => s.claude);
  $("doneLine").textContent = !n ? "Complete an exercise to generate today's report."
    : claude.length ? `Average score: ${mean(claude.map((s) => s.claude)).toFixed(1)}. Your own average: ${mean(claude.map((s) => s.mine)).toFixed(1)}. Judge progress by the weekly report.`
    : "No scored exercises today.";
  const low = lowest(claude);
  $("fix").replaceChildren(...(low
    ? [el("h2", { textContent: "Priority" }), el("p", { textContent: `${low.problem} This was your lowest area today, at ${low.score.toFixed(1)}.` }),
       el("h2", { textContent: "Assignment" }), el("p", { textContent: low.assignment })]
    : [el("h2", { textContent: "Priority" }), el("p", { textContent: "Complete a scored exercise to receive a priority and an assignment." })]));
  const moment = el("input", { id: "momentText" }), saved = el("p", { className: "note" });
  saved.setAttribute("role", "status");
  const save = el("button", { className: "quiet", textContent: "Save moment", onclick: () => {
    if (!moment.value.trim()) { moment.focus(); return; }
    store.set("moments", [...store.get("moments", []), { date: d.date, text: moment.value.trim() }].slice(-365));
    moment.value = ""; saved.textContent = "Saved. You can use it for a story in Extended Speaking.";
  } });
  $("moment").replaceChildren(el("h2", { textContent: "Moment of the day" }), el("label", { htmlFor: "momentText", textContent: "What happened today that you would tell someone about?" }), moment, el("div", { className: "row" }, save), saved);
  const copy = el("button", { textContent: "Copy session" });
  copy.onclick = async () => {
    const text = [`SESSION ${d.date}`, `Exercises: ${d.done.map(nameOf).join(", ")}`, ...(d.log ?? []).map((l) => `\n${l.drill}. ${l.prompt}\n${l.text}`)].join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; } catch { copy.after(el("textarea", { value: text, readOnly: true })); }
  };
  $("playback").replaceChildren(...(takes.length
    ? takes.map((t) => el("div", {}, el("b", { textContent: t.name }), el("audio", { controls: true, src: URL.createObjectURL(t.blob) })))
    : [el("p", { textContent: "No recordings available." })]), copy);
}

canAsk();
tick();
setInterval(tick, 1000);
show();
