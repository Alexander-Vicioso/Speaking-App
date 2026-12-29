// The guided session, as a preview: Today, and Structured Response from directions to score.
// One screen, no scrolling. The directions are always at the top, the voice line and the controls always at the bottom; only the middle changes.
import { $, el, store, day, today, tick, startClock, markDone, recording, mmss, textOf, solid } from "../core/ui.js";
import { startRecording, decode } from "../core/audio.js";
import { listen, warmUp } from "../core/listen.js";
import { canAsk, pushback, scorePrompt, readScore, lowest, log, within, ORGANIZE, NAMES, MEANS, CAP, WHY, MIN_WORDS } from "../core/score.js";
import { measureVoice, scoreVoice } from "../core/voice.js";
import { questionFor, pick } from "../drills/organize.js";
import { trace, pointsOf, fromSmall } from "./trace.js";

const line = trace($("trace"));
const some = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const squash = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const DRILLS = {
  organize: ["Structured Response", 6], clarity: ["Articulation", 3], pitch: ["Pitch Control", 4], breath: ["Breath and Stamina", 4],
  real: ["Real Situations", 6], talk: ["Extended Speaking", 5], again: ["Refine and Restate", 6], stretch: ["Expand and Condense", 4], words: ["Vocabulary", 8], strong: ["Strong Sentences", 5],
};
const PLAN = ["organize", "clarity", "pitch", "breath"]; // the preview puts the finished exercise first
const GROUPS = [["Voice", "How you sound", ["clarity", "pitch", "breath"]], ["Structure", "How you build an answer", ["organize", "talk", "again", "stretch"]], ["Language", "The words you reach for", ["words", "strong"]], ["Conversation", "Other people in the room", ["real"]]];
const WHAT = { organize: "Take a position, support it, defend it", clarity: "Clear sounds, stress and pace", pitch: "Move your voice on purpose", breath: "Breathe between ideas", real: "Rehearse a conversation before you have it", talk: "Hold one idea for minutes", again: "Say it again in half the time", stretch: "Grow one idea, then cut it down", words: "Recall a word, then use it", strong: "Borrow a structure, not a sentence" };

/* ---------- The screen ---------- */
let screen = 0; // goes up with every change, so late results know they are late
function show(at, { steps = [], n = 0, title, hint = "", stage = [], state = "", detail = "", tools = [], note = "", buttons = [] }) {
  screen++;
  $("app").dataset.at = at;
  $("leave").hidden = at === "today";
  $("steps").replaceChildren(...steps.map((s, i) => { const li = el("li", { textContent: s, className: i < n ? "past" : i === n ? "on" : "" }); if (i === n) li.setAttribute("aria-current", "step"); return li; }));
  $("title").textContent = title;
  $("hint").textContent = hint;
  $("stage").replaceChildren(...stage);
  $("stage").scrollTop = 0;
  enter($("title"), $("hint"), ...$("stage").children);
  says(state, detail);
  $("tools").replaceChildren(...tools);
  controls(buttons, note);
  if (document.activeElement === document.body) $("title").focus({ preventScroll: true });
  return screen;
}
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const enter = (...all) => { if (!calm.matches) all.forEach((e, i) => e.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: Math.min(i, 5) * 45, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" })); };
const says = (state, detail = "") => { if ($("state").textContent !== state) $("state").textContent = state; $("detail").textContent = detail; };
// The first button is the main one. Space presses it.
function controls(buttons, note = "") {
  $("note").textContent = note;
  $("buttons").replaceChildren(...buttons.map(([text, run, kind = ""], i) => {
    const b = el("button", { textContent: text, className: i || kind === "quiet" ? "quiet" : kind });
    b.onclick = () => run(b);
    if (!i && !kind.includes("nokey")) { b.dataset.main = ""; b.append(el("kbd", { textContent: "Space" })); }
    return b;
  }));
}
addEventListener("keydown", (e) => {
  if (e.repeat || $("list").open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === " " && !e.target.closest?.("button,input,textarea,a")) { const b = document.querySelector("[data-main]:not(:disabled)"); if (b) { e.preventDefault(); b.click(); } }
  if (e.key === "Escape" && recording.at === null && $("app").dataset.at !== "today") home();
});

/* ---------- Playing a recording along the line ---------- */
let sound = null, until = Infinity, watching = 0;
function hush() { sound?.pause(); }
function load(clip) {
  hush();
  sound = clip.audio ??= new Audio(URL.createObjectURL(clip.blob));
  until = Infinity;
  sound.onplay = () => { cancelAnimationFrame(watching); follow(); label(); };
  sound.onpause = () => { cancelAnimationFrame(watching); label(); };
}
let label = () => {};
function follow() {
  line.head(sound.currentTime, true);
  if (sound.currentTime >= until) { sound.pause(); return; }
  if (!sound.paused) watching = requestAnimationFrame(follow);
}
function play(from = null, to = Infinity) {
  if (from !== null) sound.currentTime = Math.max(0, from);
  until = to;
  sound.play().catch(() => says("Playback was blocked", "Press Play again."));
}
$("trace").onclick = (e) => { if (sound && $("app").dataset.at === "review") { sound.currentTime = Math.min(line.length, Math.max(0, line.at(e.clientX))); until = Infinity; line.head(sound.currentTime); } };
// Play, the whole line, and which recording is shown.
function player(clips, shown, onPick) {
  const b = el("button", { className: "quiet small", textContent: "Play" });
  b.onclick = () => { if (!sound.paused) hush(); else play(sound.ended ? 0 : null); };
  label = () => { b.textContent = sound && !sound.paused ? "Pause" : "Play"; };
  const whole = el("button", { className: "quiet small", textContent: "Show all", onclick: () => { hush(); line.head(null); line.mark({ focus: null }); line.whole(); } });
  const tabs = clips.length > 1 ? clips.map((c) => { const t = el("button", { className: "quiet small", textContent: c.name, onclick: () => onPick(c) }); t.setAttribute("aria-pressed", String(c === shown)); return t; }) : [];
  return [...tabs, b, whole];
}
const lay = (clip, extra = {}, ms = 0) => { load(clip); line.show(clip.points, { pauses: clip.pauses, words: clip.words, ...extra }, ms); };

/* ---------- Recording ---------- */
const MIC = { NotAllowedError: ["The microphone is blocked", "Choose Allow if your browser asks, then record again. Otherwise allow the microphone in the browser's site settings and reload."], NotFoundError: ["No microphone was found", "Connect one, then record again."] };
const LONG = 12; // seconds of unbroken speech before a breath is suggested. People talking freely breathe about every 4 to 5.
let mic = null;
// Shows the live voice, then hands over { r, blob, points, words, pauses }.
async function record(button, { aim = 0, least = 1, stop = "Stop", then }) {
  if (mic || button.disabled) return;
  button.disabled = true;
  hush();
  says("Opening the microphone");
  const mine = screen;
  let now = null, wait = 0;
  const live = await startRecording((_, t) => { $("live") && ($("live").textContent = mmss(t) + (aim ? ` of ${mmss(aim)}` : "")); }, (x, rate, t) => {
    const s = line.hear(x, rate, t);
    if (!s || t < wait) return;
    const next = !s.spoke ? "Listening" : !s.talking ? "Pause" : s.for > LONG ? "Take a breath" : "Speaking";
    if (next !== now) { now = next; wait = t + 0.25; $("app").dataset.live = next === "Take a breath" ? "breath" : next === "Pause" ? "pause" : ""; }
    says(next, next === "Pause" ? `${s.for.toFixed(1)}s` : next === "Take a breath" ? "at the end of this thought" : "");
  }).catch((e) => { console.error(e); button.disabled = false; says(...(MIC[e.name] ?? ["Recording couldn't start", String(e.message || e)])); return null; });
  if (!live) return;
  if (mine !== screen) { live.stop(); return; }
  mic = live;
  recording.at = location.hash;
  line.start();
  $("app").dataset.rec = "";
  controls([[stop, finish, "stop"]]);
  $("buttons").prepend(el("output", { id: "live", textContent: "0:00" }));

  async function finish() {
    mic = null; recording.at = null;
    delete $("app").dataset.rec; delete $("app").dataset.live;
    line.stop();
    controls([]);
    says("Reading your answer");
    const blob = await live.stop();
    const clip = await understand(blob);
    if (mine !== screen) return;
    if (clip && solid(textOf(clip.r)) >= least) { then(clip); return; }
    const n = clip ? solid(textOf(clip.r)) : 0;
    if (!clip) says("That couldn't be transcribed", "Check your connection, then record again.");
    else says(n ? "A fuller answer is needed" : "No speech was detected", n ? `That was ${some(n, "word")}, not counting fillers. This step needs ${least}.` : "Check your microphone, then record again.");
    controls([["Record again", (b) => record(b, { aim, least, stop, then }), "rec"]]);
  }
}
async function understand(blob) {
  try {
    const r = await listen(blob, { onStep: (s) => says("Reading your answer", s) });
    store.set("day", { ...day(), voiced: (day().voiced ?? 0) + r.length });
    const points = pointsOf(await decode(blob));
    return { r, blob, points, words: timed(r), pauses: pausesOf(r) };
  } catch (e) { console.error(e); return null; }
}
// Every word with a time, estimated from its place in its line until the audio has been matched.
const timed = (r) => r.lines.flatMap((l) => { const w = l.text.split(/\s+/).filter(Boolean), all = w.reduce((n, x) => n + x.length + 1, 0); let at = l.start; return w.map((text) => { const t = at; at += ((text.length + 1) / all) * (l.end - l.start); return { text, t, end: at }; }); });
// A pause breaks a thought when the words before it don't close a phrase.
const pausesOf = (r) => r.pauses.map((p) => { const i = r.lines.findLastIndex((l) => l.end <= p.start + 0.05); return { start: p.start, end: p.end, broke: i >= 0 && Boolean(r.lines[i + 1]) && !/[.?!,;:—–-]["”’)]*$/.test(r.lines[i].text) }; });

/* ---------- Today ---------- */
function home() {
  if (recording.at !== null) return;
  hush(); sound = null;
  const d = day(), left = PLAN.filter((id) => !d.done.includes(id)), scores = store.get("scores", []), minutes = left.reduce((n, id) => n + DRILLS[id][1], 0), next = left[0], low = lowest(scores.slice(-3));
  const teaser = { organize: questionFor(), clarity: "Read one passage until every word is clear", pitch: "One line, two meanings", breath: "One idea, one breath" };
  const plan = el("ol", { id: "plan" }, ...PLAN.map((id) => {
    const done = d.done.includes(id), last = scores.findLast((s) => s.drill === id)?.claude;
    const b = el("button", { onclick: () => begin(id) }, el("b", { textContent: DRILLS[id][0] }), el("span", { textContent: teaser[id] }), el("small", { textContent: [done ? "Done" : `${DRILLS[id][1]} minutes`, last ? `last score ${last.toFixed(1)}` : ""].filter(Boolean).join(", ") }));
    const li = el("li", { className: done ? "done" : id === next ? "on" : "" }, b); li.style.flexGrow = DRILLS[id][1]; return li;
  }));
  const saved = store.get("lastLine", null);
  show("today", {
    title: !next ? "Session complete" : left.length < PLAN.length ? `${some(left.length, "exercise")} left, ${minutes} minutes` : `${some(left.length, "exercise")}, ${minutes} minutes`,
    hint: low ? `Carry this forward: ${low.assignment}` : "Start with the first. Each one leads into the next.",
    stage: [plan],
    state: saved ? `Your last answer${saved.score ? `: ${saved.score.toFixed(1)}` : ""}` : "This line is your voice", detail: saved ? saved.q : "It rises and falls with your pitch, and thickens as you get louder.",
    buttons: [[next === "organize" ? "Begin" : "New question", () => begin("organize"), "go"], ["Check microphone", check]],
    note: "Preview: only Structured Response opens.",
  });
  if (saved) line.show(fromSmall(saved.line)); else line.clear();
  tick();
}
function begin(id) {
  if ($("list").open) $("list").close();
  if (id !== "organize") { $("note").textContent = `${DRILLS[id][0]} isn't part of this preview. Structured Response is.`; return; }
  startClock(); warmUp();
  ask(day().done.includes("organize") ? pick() : questionFor());
}
// Six seconds of the live line, and a verdict on the microphone.
async function check(b) {
  if (mic || recording.at !== null) return;
  b.disabled = true;
  const mine = screen;
  let last = null;
  const live = await startRecording(() => {}, (x, rate, t) => { last = line.hear(x, rate, t) ?? last; }).catch((e) => { says(...(MIC[e.name] ?? ["The microphone couldn't open", ""])); b.disabled = false; return null; });
  if (!live) return;
  if (mine !== screen) { live.stop(); return; }
  line.start(); recording.at = location.hash; $("app").dataset.rec = "";
  says("Say anything", "Count to ten, or describe the room.");
  for (const x of $("buttons").children) x.disabled = true;
  setTimeout(async () => {
    recording.at = null; delete $("app").dataset.rec;
    line.stop();
    for (const x of $("buttons").children) x.disabled = false;
    const quiet = !last?.spoke || last.loud < -48, noisy = last && last.loud - last.quiet < 15;
    says(!last?.spoke ? "No voice was heard" : quiet ? "Your voice is faint" : noisy ? "There is a lot of background noise" : "Your microphone is clear", quiet ? "Move closer, or raise the microphone's input volume." : noisy ? "A quieter room or a closer microphone will help." : "You're ready to begin.");
    await live.stop();
  }, 6000);
}
$("all").onclick = () => {
  if (recording.at !== null) return;
  $("list").replaceChildren(el("div", { className: "head" }, el("h2", { textContent: "All exercises" }), el("button", { className: "quiet small", textContent: "Close", onclick: () => $("list").close() })), ...GROUPS.map(([g, what, ids]) => el("section", {}, el("div", {}, el("h3", { textContent: g }), el("p", { textContent: what })), el("ul", {}, ...ids.map((id) => el("li", {}, el("button", { disabled: id !== "organize", onclick: () => begin(id) }, el("b", { textContent: DRILLS[id][0] }), el("span", { textContent: WHAT[id] }), el("small", { textContent: `${DRILLS[id][1]} min` }))))))), el("p", { className: "foot", textContent: "Preview: only Structured Response opens." }));
  $("list").showModal();
};
$("leave").onclick = home;

/* ---------- Structured Response ---------- */
const STEPS = ["Answer", "Respond", "Rate", "Result"];
const SHAPE = [["Point", "Your position", "point"], ["Reason", "Why it's true", "reason"], ["Example", "One real case", "example"], ["Point", "Close on it, shorter", "point"]];
// Each part of an answer keeps one color, from the plan to its place on the line. Nothing else uses these colors.
const tag = (part, text) => { const t = el("b", { className: "tag", textContent: text }); t.dataset.part = part; return t; };
const big = (text, small) => el("div", { className: `ask${text.length > 150 ? " longer" : text.length > 70 ? " long" : ""}` }, ...(small ? [el("small", { textContent: small })] : []), el("p", { textContent: text }));

function ask(q) {
  line.clear();
  show("record", { steps: STEPS, n: 0, title: "Answer this question aloud", hint: "Follow the four parts in order. One to two minutes.", stage: [big(q), el("ol", { className: "shape" }, ...SHAPE.map(([b, t, k]) => el("li", {}, tag(k, b), el("span", { textContent: t }))))],
    state: "Ready", detail: "The line will follow your voice.", buttons: [["Record", (b) => record(b, { least: MIN_WORDS, then: (clip) => object(q, { ...clip, name: "Answer", prompt: q }) }), "rec"], ["Another question", () => ask(pick(q))]] });
}

async function object(q, first) {
  const mine = show("record", { steps: STEPS, n: 1, title: "An objection is coming", hint: "You will answer it aloud. Play your answer while you wait.", stage: [big(q)], state: "Your answer", detail: mmss(first.r.length), tools: player([first], first), note: "Claude is reading what you said." });
  lay(first);
  const push = await pushback(q, textOf(first.r));
  if (mine !== screen) return;
  show("record", { steps: STEPS, n: 1, title: "Respond to this objection aloud", hint: "Grant what is fair, answer the rest, then return to your position.", stage: [big(push, q)], state: "Ready", detail: "One or two sentences is enough.",
    buttons: [["Record", (b) => record(b, { least: 5, then: (clip) => rate(q, push, [first, { ...clip, name: "Response", prompt: push }]) }), "rec"]] });
  hush(); line.clear();
}

function rate(q, push, clips) {
  const areas = [...ORGANIZE, "voice"], own = Object.fromEntries(areas.map((a) => [a, 5]));
  const measuring = measureVoice(clips.map((c) => [c.r, c.blob])).then((m) => {
    // The measured word times replace the estimates.
    if (m.ok) for (const c of clips) { const w = m.clips.find((x) => x.blob === c.blob)?.words; if (w?.length) c.words = w.map((x) => ({ text: x.word, t: x.start, end: x.end })); }
    return m;
  });
  const rows = el("div", { id: "rate" }, ...areas.map((a) => {
    const out = el("output", { textContent: "5.0" }), input = el("input", { type: "range", min: 1, max: 10, step: 0.1, value: 5, id: `my-${a}` });
    const fill = () => { out.textContent = own[a].toFixed(1); input.style.setProperty("--at", `${((own[a] - 1) / 9) * 100}%`); };
    input.oninput = () => { own[a] = Number(input.value); fill(); }; fill();
    return el("div", { id: `row-${a}` }, el("label", { htmlFor: input.id }, tag(a, NAMES[a]), el("span", { textContent: MEANS[a] })), input, out);
  }));
  const shown = (c) => { lay(c); $("tools").replaceChildren(...player(clips, c, shown)); says(c.name, c.prompt); };
  const go = (b) => score(b);
  const mine = show("review", { steps: STEPS, n: 2, title: "Rate yourself first", hint: "Play it back, then rate each area. 5 is average, 7 is exceptional.", stage: [rows], buttons: [["Submit my ratings", go, "go"]] });
  shown(clips[0]);
  measuring.then((m) => { if (!m.ok && mine === screen) $("row-voice").replaceChildren(el("p", { textContent: `Delivery is left out this time, because ${m.reason}.` })); });

  async function score(b, again = false) {
    if (b.disabled) return;
    b.disabled = true; hush(); line.whole();
    for (const i of rows.querySelectorAll("input")) i.disabled = true;
    $("note").textContent = "Claude is scoring your answer.";
    $("app").dataset.busy = "";
    const measured = await measuring, answer = textOf(clips[0].r), reply = textOf(clips[1].r), text = `First answer: ${answer}\n\nObjection from Claude, not the speaker: ${push}\n\nResponse to the objection: ${reply}`;
    let result = null, voice = null, why = "Scoring isn't available on this page.";
    try {
      const claude = await canAsk();
      if (claude) {
        result = readScore(await within(90, claude.json(scorePrompt({ question: q, text, parts: ORGANIZE, voice: measured.ok }), again ? { cache: false } : {})), ORGANIZE, `${answer}\n${reply}`);
        if (measured.ok) voice = scoreVoice(measured, result.keys);
      }
    } catch (e) { console.warn(e); why = WHY[e.code] ?? "Scoring didn't complete. Your answer is still here, so try again."; }
    delete $("app").dataset.busy;
    if (mine !== screen) return;
    if (!result) { controls([["Try scoring again", (x) => score(x, true), "go"], ["Finish without a score", () => { markDone("organize"); home(); }]], why); return; }
    log("Structured Response", q, text);
    if (!measured.ok) delete own.voice;
    reveal(q, push, clips, own, result, voice);
  }
}

// Where a quote was said: [recording, from, to].
function find(clips, quote) {
  const want = squash(quote.split(/\.{3}|…/)[0]).split(" ").filter(Boolean);
  if (!want.length) return null;
  for (const c of clips) {
    const have = c.words.flatMap((w) => squash(w.text).split(" ").filter(Boolean).map((k) => [k, w]));
    const i = have.findIndex((_, n) => want.every((k, j) => have[n + j]?.[0] === k));
    if (i >= 0) return { clip: c, from: have[i][1].t, to: have[i + want.length - 1][1].end };
  }
  return null;
}

function reveal(q, push, clips, own, result, voice) {
  const words = result.total;
  if (voice) result.parts.voice = { score: Math.min(CAP, Math.round(voice.score * 10) / 10), quote: "", why: voice.why };
  const areas = Object.keys(result.parts), scores = Object.fromEntries(areas.map((a) => [a, result.parts[a].score])), total = Math.round(mean(Object.values(scores)) * 10) / 10, mine = mean(Object.values(own));
  const weak = areas.reduce((a, b) => (scores[b] < scores[a] ? b : a)), think = weak === "voice" ? voice.question : result.question, d = day(), before = store.get("scores", []).filter((s) => s.parts);
  const entry = { drill: "organize", claude: total, mine, parts: scores, words, ...(voice && { voice: Object.fromEntries(voice.parts.map((p) => [p.id, Math.round(p.number * 100) / 100])) }) };
  store.set("day", { ...d, scores: [...(d.scores ?? []), entry] });
  store.set("scores", [...store.get("scores", []), { date: d.date, q, ...entry }].slice(-500));
  const place = Object.fromEntries(areas.map((a) => [a, a === "voice" ? null : find(a === "pushback" ? [...clips].reverse() : clips, result.parts[a].quote)]));

  const figure = (who, n) => el("div", {}, el("span", { textContent: who }), el("b", { textContent: n.toFixed(1) }));
  const list = el("ul", { id: "areas" }, ...areas.map((a) => {
    const b = el("button", { onclick: () => choose(a) }, tag(a, NAMES[a]), el("i", {}, el("u"), el("s")), el("output", { textContent: scores[a].toFixed(1) }));
    b.dataset.area = a; b.style.setProperty("--me", `${((own[a] - 1) / 9) * 100}%`); b.style.setProperty("--claude", `${((scores[a] - 1) / 9) * 100}%`);
    b.setAttribute("aria-label", `${NAMES[a]}: Claude ${scores[a].toFixed(1)}, you ${own[a].toFixed(1)}`);
    return el("li", {}, b);
  }));
  const proof = el("div", { id: "proof" });
  const close = Math.abs(total - mine) < 0.5 ? "You and Claude agree." : mine < total ? "You were harder on yourself than Claude was." : "You rated this higher than Claude did.";
  show("review", { steps: STEPS, n: 3, title: scores[weak] >= 6 ? `${NAMES[weak]} has the most room to grow` : `${NAMES[weak]} held this answer back`, hint: result.parts[weak].why,
    stage: [el("div", { id: "result" }, el("div", { id: "total" }, figure("Claude", total), figure("You", mine), el("p", { textContent: `${close}${result.off ? " This answered a different question, so each area is limited to 3." : ""}` })), list, proof)],
    buttons: [[`Redo your ${NAMES[weak].toLowerCase()}`, () => redo(q, push, clips, weak, think, place[weak]), "go"], ["Finish", done]],
    note: result.misheard.length ? `Not counted against you, probably misheard: ${result.misheard.join(", ").replaceAll("->", "for")}.` : "" });
  let shown = null;
  const pins = (c) => areas.filter((a) => place[a]?.clip === c).map((a) => ({ t: place[a].from, label: NAMES[a], id: a, end: place[a].to }));
  function put(c, a, ms) { shown = c; lay(c, { pins: pins(c).map((p) => ({ ...p, on: p.id === a })) }, ms); store.set("lastLine", { q, score: total, line: c === clips[0] ? line.small() : store.get("lastLine", {}).line ?? line.small() }); $("tools").replaceChildren(...player(clips, c, (x) => { put(x, null); says(x.name, x.prompt); })); }
  function choose(a, first) {
    for (const b of list.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset.area === a));
    const part = result.parts[a], at = place[a], last = before.findLast((s) => a in s.parts)?.parts[a];
    const c = at?.clip ?? clips[a === "pushback" ? 1 : 0];
    hush();
    if (c !== shown) put(c, a); else line.mark({ pins: pins(c).map((p) => ({ ...p, on: p.id === a })), focus: null });
    line.head(null);
    if (at && !first) { line.mark({ focus: [at.from, at.to] }); line.zoom(at.from, at.to); } else line.whole();
    says(c.name, c.prompt);
    proof.replaceChildren(...(part.quote ? [el("q", { textContent: part.quote })] : []), el("p", { textContent: part.why }),
      ...(a === "voice" ? [el("dl", {}, ...voice.parts.map((p) => el("div", {}, el("dt", { textContent: p.name }), el("dd", { textContent: p.value }), el("dd", { textContent: p.score.toFixed(1) }))))] : []),
      ...(a === weak && think ? [el("p", { className: "think", textContent: think })] : []),
      el("div", { className: "row" }, ...(at ? [el("button", { className: "quiet small", textContent: `Hear it at ${mmss(at.from)}`, onclick: () => { line.mark({ focus: [at.from, at.to] }); play(at.from - 0.3, at.to + 0.3); } })] : []),
        el("small", { textContent: [`You gave this ${own[a].toFixed(1)}`, last === undefined ? "" : `last time Claude gave it ${last.toFixed(1)}`].filter(Boolean).join(", ") })));
    enter(proof);
    if (!first) proof.scrollIntoView({ block: "end" }); // on a phone the evidence sits below the list
  }
  choose(weak, true);
  if (!store.get("lastLine", null)) store.set("lastLine", { q, score: total, line: line.small() });
  if (!calm.matches) { // the score arrives from your own rating
    const b = $("total").querySelector("b"), from = performance.now(), at = screen;
    (function run(t) { const k = Math.min(1, Math.max(0, (t - from) / 900)), e = 1 - (1 - k) ** 3; b.textContent = (mine + (total - mine) * e).toFixed(1); if (k < 1 && at === screen) requestAnimationFrame(run); })(from);
  }
}

function redo(q, push, clips, area, think, at) {
  hush();
  const old = at?.clip ?? clips[area === "pushback" ? 1 : 0];
  line.clear();
  show("record", { steps: STEPS, n: 3, title: `Say one part again: ${NAMES[area].toLowerCase()}`, hint: `${MEANS[area]}. About 30 seconds.`, stage: [big(think || MEANS[area], area === "pushback" ? push : q)], state: "Ready", detail: "Only this part, not the whole answer.",
    buttons: [["Record", (b) => record(b, { aim: 30, least: 5, then: (clip) => compare(q, area, { ...old, name: "First" }, { ...clip, name: "Second", prompt: NAMES[area] }, at) }), "rec"], ["Skip", done]] });
}
function compare(q, area, first, second, at) {
  const clips = [first, second];
  const shown = (c) => { lay(c); if (c === first && at) { line.mark({ focus: [at.from, at.to] }); line.zoom(at.from, at.to); sound.currentTime = Math.max(0, at.from - 0.3); } $("tools").replaceChildren(...player(clips, c, shown)); says(`${c.name} version`, ""); for (const b of pair.children) b.setAttribute("aria-pressed", String(b.dataset.name === c.name)); };
  const text = (c) => (c === first && at ? c.words.filter((w) => w.t >= at.from - 0.05 && w.t < at.to).map((w) => w.text).join(" ") : textOf(c.r));
  const pair = el("div", { id: "pair" }, ...clips.map((c) => { const b = el("button", { onclick: () => { shown(c); play(); } }, el("b", { textContent: `${c.name} version` }), el("q", { textContent: text(c) }), el("small", { textContent: "Play" })); b.dataset.name = c.name; return b; }));
  const choice = (name) => () => { store.set("redos", [...store.get("redos", []), { date: today(), drill: "organize", part: area, stronger: name }].slice(-200)); done(); };
  show("review", { steps: STEPS, n: 3, title: "Which version is stronger?", hint: "Play both before you decide.", stage: [pair], buttons: [["Second", choice("Second"), "go nokey"], ["First", choice("First")], ["About the same", choice("About the same")]] });
  shown(second);
}
function done() { markDone("organize"); home(); }

canAsk();
home();
setInterval(tick, 1000);
