// Shared pieces: saving, the clock, the record button and the drill page.
import { startRecording } from "./audio.js";
import { listen } from "./listen.js";

export const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
export const secs = (n) => `${n.toFixed(1)}s`;

export const takes = []; // today's recordings, kept in this tab only
export const keep = (name, blob) => {
  const old = takes.findIndex((t) => t.name === name);
  if (old >= 0) takes.splice(old, 1);
  takes.push({ name, blob });
};
export const wordsOf = (text) => text.split(/\s+/).filter(Boolean);
export const textOf = (r) => r.lines.map((l) => l.text).join(" ");

export const BALL = `<svg viewBox="0 0 100 100" fill="none" stroke="#3a0a21" stroke-width="3" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#f26419"/><path d="M50 3v94M3 50h94M17 17c20 18 20 48 0 66M83 17c-20 18-20 48 0 66"/></svg>`;
const STOP = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#3a0a21"/><rect x="33" y="33" width="34" height="34" rx="4" fill="#fff"/></svg>`;

/* ---------- Session clock: 30 minutes a day at most ---------- */
export const today = () => new Date().toLocaleDateString("en-CA");
export const day = () => { const d = store.get("day", {}); return d.date === today() ? d : { date: today(), done: [] }; };
export function startClock() { const d = day(); if (!d.started) store.set("day", { ...d, started: Date.now() }); tick(); }
export function markDone(id) { const d = day(); store.set("day", { ...d, done: [...new Set([...d.done, id])] }); tick(); }
export function tick() {
  const d = day();
  const end = d.ended ?? Date.now();
  const left = Math.max(0, 1800 - (d.started ? Math.floor((end - d.started) / 1000) : 0));
  $("clock").textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  $("spots").textContent = `${d.done.length}/6`;
}
setInterval(tick, 1000);

/* ---------- The ball: press it to record, used everywhere ---------- */
const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
export function recorder(label, onResult, aim = 0) {
  const button = el("button", { className: "ball", innerHTML: BALL });
  const lead = el("div", { className: "lead" });
  const say = (name, text = name) => { button.setAttribute("aria-label", name); lead.textContent = text; };
  const canvas = el("canvas", { width: 600, height: 112 });
  canvas.setAttribute("aria-hidden", "true");
  const status = el("p", { className: "status dim" });
  status.setAttribute("role", "status");
  const box = el("div", { className: "rec" }, button, lead, canvas, status);
  say(label);
  const pen = canvas.getContext("2d");
  let live = null, bars = [], seconds = 0;

  const draw = (level, time) => {
    seconds = time;
    bars.push(Math.min(1, level * 7));
    bars = bars.slice(-75);
    pen.clearRect(0, 0, 600, 112);
    pen.fillStyle = "#f26419";
    bars.forEach((b, i) => pen.fillRect(i * 8, 56 - b * 50 - 2, 5, b * 100 + 4));
    lead.textContent = mmss(time) + (aim ? ` of ${mmss(aim)}` : "");
  };

  button.onclick = async () => {
    button.disabled = true;
    try {
      if (!live) {
        status.textContent = "Asking for your microphone";
        live = await startRecording(draw);
        button.innerHTML = STOP;
        say("Stop", "0:00");
        status.textContent = "Recording. Press the button to stop.";
        box.classList.add("live");
      } else {
        const blob = await live.stop();

        live = null;
        box.classList.remove("live");
        button.innerHTML = BALL;
        say("Working on it");
        const result = await listen(blob, { onStep: (s) => (status.textContent = s) });
        status.textContent = result.lines.length ? "" : "I didn't hear any speech. Check that the right microphone is picked, then try again.";
        say("Record again");
        if (result.lines.length) onResult(result, blob);
      }
    } catch (e) {
      console.error(e);
      live = null;
      box.classList.remove("live");
      button.innerHTML = BALL;
      say(label);
      status.textContent = e.name === "NotAllowedError"
        ? "The microphone is blocked. If you were just asked, choose Allow and press the button again. If not, click the icon left of the web address, allow the microphone, and reload."
        : e.name === "NotFoundError" ? "No microphone found. Plug one in and try again."
        : `Something broke: ${e.message || e}`;
    }
    button.disabled = false;
  };
  return box;
}

/* ---------- One page for every drill: a title, the steps, and what to do now ---------- */
export function open(title, hint) {
  startClock();
  $("drillTitle").textContent = title;
  $("drillHint").textContent = hint;
}
export function step(names, n, title, hint, ...rest) {
  $("steps").replaceChildren(...names.map((t, i) => {
    const li = el("li", { className: i === n ? "on" : i < n ? "past" : "", textContent: t });
    if (i === n) li.setAttribute("aria-current", "step");
    return li;
  }));
  $("drillBody").replaceChildren(el("h2", { textContent: title }), el("p", { textContent: hint }), ...rest);
  scrollTo(0, 0);
}
export const row = (...kids) => el("div", { className: "row" }, ...kids);
export const btn = (text, onclick, quiet) => el("button", { textContent: text, onclick, className: quiet ? "quiet" : "" });
export const said = (text) => el("blockquote", { textContent: text });
export function finishDrill(id, ...more) {
  markDone(id);
  return row(el("a", { className: "go", href: "#home", textContent: "Next spot" }), ...more);
}
