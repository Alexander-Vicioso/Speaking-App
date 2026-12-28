// Shared pieces: saving, the clock, the record button and the drill page.
import { startRecording } from "./audio.js";
import { listen, warmUp } from "./listen.js";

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

/* ---------- Session clock: 30 minutes a day at most ---------- */
export const today = () => new Date().toLocaleDateString("en-CA");
export const dayName = (iso) => new Date(`${iso}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const day = () => { const d = store.get("day", {}); return d.date === today() ? d : { date: today(), done: [] }; };
export function startClock() { const d = day(); if (!d.started) store.set("day", { ...d, started: Date.now() }); tick(); }
export function markDone(id) { const d = day(); const done = [...new Set([...d.done, id])]; store.set("day", { ...d, done }); store.set("days", { ...store.get("days", {}), [d.date]: done.length }); tick(); }
export function tick() {
  const d = day();
  const end = d.ended ?? Date.now();
  const left = Math.max(0, 1800 - (d.started ? Math.floor((end - d.started) / 1000) : 0));
  $("clock").textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  $("clockBar").style.width = `${(left / 1800) * 100}%`;
}
/* ---------- Recording ---------- */
const color = (name) => getComputedStyle(document.body).getPropertyValue(name);
export const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

// The numbers from the plan's tracking table, for one recording.
export function measure(r) {
  const text = textOf(r), words = wordsOf(text).length, minutes = Math.max(r.length / 60, 1 / 60);
  const sentences = text.split(/[.?!]+/).map((t) => wordsOf(t).length).filter(Boolean);
  const ends = r.lines.map((l) => /[.?!]["”’)]*$/.test(l.text));
  const mid = r.pauses.filter((p) => { const i = r.lines.findLastIndex((l) => l.end <= p.start + 0.05); return i >= 0 && !ends[i]; }).length;
  return { length: r.length, words, pace: words / minutes, wait: r.wait, mid, between: r.pauses.length - mid,
    fillers: (r.ums.length + (text.match(/\blike\b/gi)?.length ?? 0)) / minutes,
    short: Math.min(...sentences, Infinity), average: avg(sentences) ?? 0, long: Math.max(...sentences, 0) };
}

// While recording, the page stays where it is and a bar at the bottom holds the time, the level and Stop.
// "read" is the element to keep in view, for exercises that are read aloud.
export function recorder(label, onResult, { aim = 0, read = null, track = true } = {}) {
  const button = el("button", { textContent: label });
  const timer = el("div", { className: "timer" }), canvas = el("canvas", { width: 1040, height: 112 });
  canvas.setAttribute("aria-hidden", "true");
  const status = el("p", { className: "status" });
  status.setAttribute("role", "status");
  const box = el("div", { className: "rec" }, timer, canvas, button, status);
  const pen = canvas.getContext("2d");
  let live = null, levels = [];

  const draw = (level, time) => {
    levels = [...levels, Math.min(1, level * 7)].slice(-130);
    pen.clearRect(0, 0, 1040, 112);
    pen.fillStyle = color("--level");
    levels.forEach((v, i) => pen.fillRect(i * 8, 56 - v * 50 - 1, 3, v * 100 + 2));
    timer.textContent = mmss(time) + (aim ? ` of ${mmss(aim)}` : "");
  };

  // Leaving the page ends a recording and lets go of the microphone.
  const leave = () => { const open = live; live = null; box.classList.remove("live"); open?.stop().catch(() => {}); };
  button.onclick = async () => {
    button.disabled = true;
    try {
      if (!live) {
        status.textContent = "Requesting microphone access";
        live = await startRecording(draw);
        if (!box.isConnected) return leave();
        addEventListener("hashchange", leave, { once: true });
        levels = [];
        button.textContent = "Stop";
        status.textContent = "Recording";
        box.classList.add("live");
        if (read) read.scrollIntoView({ block: read.offsetHeight > innerHeight - 180 ? "start" : "center" });
        else if (box.closest("#drill")) scrollTo(0, 0);
      } else {
        removeEventListener("hashchange", leave);
        const blob = await live.stop();
        live = null;
        box.classList.remove("live");
        button.textContent = "Processing";
        const result = await listen(blob, { onStep: (s) => (status.textContent = s) });
        if (!box.isConnected || !box.offsetParent) return; // they went elsewhere while it was being transcribed
        status.textContent = result.lines.length ? "" : "No speech was detected. Check your microphone selection and try again.";
        button.textContent = "Record again";
        $("notice").hidden = !result.faint;
        if (result.lines.length) {
          if (track) store.set("measures", [...store.get("measures", []), { date: today(), drill: location.hash.slice(1), ...measure(result) }].slice(-1000));
          onResult(result, blob);
        }
      }
    } catch (e) {
      console.error(e);
      live = null;
      box.classList.remove("live");
      button.textContent = label;
      status.textContent = e.name === "NotAllowedError"
        ? "Microphone access is blocked. Choose Allow if prompted, then record again. Otherwise, allow the microphone in your browser's site settings and reload."
        : e.name === "NotFoundError" ? "No microphone was found. Connect one and try again."
        : `Something went wrong: ${e.message || e}`;
    }
    button.disabled = false;
  };
  return box;
}

/* ---------- Review: timeline, transcript and the numbers for one recording ---------- */
export function review(r, blob) {
  const audio = new Audio(URL.createObjectURL(blob));
  const play = el("button", { className: "quiet", textContent: "Play" }), clock = el("span", { textContent: `0:00 of ${mmss(r.length)}` });
  const canvas = el("canvas"), head = el("i"), wave = el("div", { className: "wave" }, canvas, head);
  const go = (t) => { audio.currentTime = Math.max(0, t); audio.play().catch(() => {}); };
  const move = () => { head.style.left = `${(audio.currentTime / r.length) * 100}%`; clock.textContent = `${mmss(audio.currentTime)} of ${mmss(r.length)}`; const now = r.lines.findLastIndex((l) => l.start <= audio.currentTime + 0.05); box.querySelectorAll(".said button").forEach((b, i) => b.classList.toggle("on", !audio.paused && i === now)); if (!audio.paused) requestAnimationFrame(move); };
  play.onclick = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
  audio.onplay = () => { play.textContent = "Pause"; move(); };
  audio.onpause = () => { play.textContent = "Play"; move(); };
  audio.onseeked = move;
  wave.onclick = (e) => { const box = wave.getBoundingClientRect(); go(((e.clientX - box.left) / box.width) * r.length); };

  const draw = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio || 1, x = (t) => (t / r.length) * w;
    if (!w) return;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const pen = canvas.getContext("2d");
    pen.scale(dpr, dpr);
    pen.fillStyle = color("--pause");
    for (const p of r.pauses) pen.fillRect(x(p.start), 0, x(p.end) - x(p.start), h);
    const bars = Math.floor(w / 4), top = Math.max(...r.shape, 0.01);
    pen.fillStyle = color("--wave");
    for (let i = 0; i < bars; i++) {
      const v = Math.max(...r.shape.slice(Math.floor((i / bars) * r.shape.length), Math.floor(((i + 1) / bars) * r.shape.length) || 1), 0) / top;
      pen.fillRect(i * 4, h / 2 - v * h * 0.36 - 0.5, 2, v * h * 0.72 + 1);
    }
    pen.fillStyle = color("--um");
    for (const u of r.ums) { pen.fillRect(x(u.at) - 1, 4, 2, h - 8); pen.fillRect(x(u.at) - 4, 4, 8, 4); }
  };
  new ResizeObserver(draw).observe(canvas);

  const lines = r.lines.flatMap((line, l) => {
    const before = l && r.pauses.find((p) => p.start >= r.lines[l - 1].end - 0.05 && p.end <= line.start + 0.05);
    const text = el("span", {}, ...wordsOf(line.text).flatMap((w, i) => [r.ums.some((u) => u.line === l && u.word === i) ? el("mark", { textContent: w }) : w, " "]));
    return [before ? el("div", { className: "hush", textContent: `${secs(before.end - before.start)} pause` }) : null,
      el("button", { onclick: () => go(line.start), title: "Play from here" }, el("time", { textContent: mmss(line.start) }), text)].filter(Boolean);
  });
  const key = (c, text) => { const s = el("span", { textContent: text }); s.style.setProperty("--c", c); return s; };
  const box = el("div", { className: "review" },
    el("div", { className: "bar" }, play, clock), wave,
    el("div", { className: "key" }, key("var(--pause)", `${r.pauses.length} pause${r.pauses.length === 1 ? "" : "s"}`), key("var(--um)", `${r.ums.length} filler word${r.ums.length === 1 ? "" : "s"}, approximate position`)),
    el("div", { className: "said" }, ...lines));
  return box;
}
export function numbers(r) {
  const m = measure(r);
  return stats([["Length", mmss(m.length)], ["Words", m.words], ["Words per minute", Math.round(m.pace)], ["Time to first word", secs(m.wait)],
    ["Pauses mid-sentence", m.mid], ["Pauses between sentences", m.between], ["Filler words per minute", m.fillers.toFixed(1)],
    ["Sentence length", `${Number.isFinite(m.short) ? m.short : 0} to ${m.long} words`]]);
}
export const stats = (rows) => el("dl", { className: "stats" }, ...rows.map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v }))));
export const split = (left, right) => el("div", { className: "split" }, el("div", {}, ...left), el("div", {}, ...right));
export function table(head, rows, className = "") {
  const cell = (tag, c) => { const [v, k] = Array.isArray(c) ? c : [c]; return el(tag, { className: k ?? "" }, v); };
  return el("table", { className }, el("thead", {}, el("tr", {}, ...head.map((c) => cell("th", c)))), el("tbody", {}, ...rows.map((r) => el("tr", {}, ...r.map((c) => cell("td", c))))));
}

/* ---------- One page for every drill: a title, the steps, and what to do now ---------- */
export function open(title, hint) {
  startClock();
  warmUp();
  $("drillTitle").textContent = title;
  $("drillHint").textContent = hint;
}
export function step(names, n, title, hint, ...rest) {
  $("steps").replaceChildren(...names.map((t, i) => {
    const li = el("li", { className: i === n ? "on" : i < n ? "past" : "", textContent: t });
    if (i === n) li.setAttribute("aria-current", "step");
    return li;
  }));
  $("drillBody").replaceChildren(...(title ? [el("h2", { textContent: title })] : []), ...(hint ? [el("p", { className: "dim", textContent: hint })] : []), ...rest);
  scrollTo(0, 0);
}
export const row = (...kids) => el("div", { className: "row" }, ...kids);
export const btn = (text, onclick, quiet) => el("button", { textContent: text, onclick, className: quiet ? "quiet" : "" });
export const said = (text) => el("blockquote", { textContent: text });
// app.js fills this in, because it knows the order of the exercises.
export const hooks = {};
export function finishDrill(id, ...more) {
  const first = !day().done.includes(id);
  markDone(id);
  return hooks.finished(id, first, more);
}
