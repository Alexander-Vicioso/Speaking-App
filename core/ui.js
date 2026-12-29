// Shared pieces: saving, the clock, the record button and the drill page.
import { startRecording } from "./audio.js";
import { listen, warmUp } from "./listen.js";
import { fillersOf } from "./fillers.js";

export const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn(e); $("unsaved").hidden = false; } },
};
export const secs = (n) => `${n.toFixed(1)}s`;

export const takes = []; // today's recordings, kept in this tab only
const heard = new WeakMap(); // what listen() returned for each recording
// Keeps a recording for the daily report. What was said and how it went is saved for the day, so the report survives a reload even though the audio doesn't.
// Recording the same thing again replaces the earlier take. The same exercise with another question or passage is kept beside it.
export const idOf = (t) => `${t.name}|${t.prompt ?? ""}`;
export const keep = (name, blob, prompt = "") => {
  const same = (t) => idOf(t) === idOf({ name, prompt }), old = takes.findIndex(same), r = heard.get(blob);
  if (old >= 0) takes.splice(old, 1);
  takes.push({ name, prompt, blob, r });
  const m = r && measure(r), text = r ? textOf(r) : "";
  const about = { name, prompt, ...(m && { length: m.length, words: m.words, pace: m.pace, mid: m.mid, fillers: fillersOf(r).length, text: text.slice(0, 160) }) };
  store.set("day", { ...day(), takes: [...(day().takes ?? []).filter((t) => !same(t)), about].slice(-60) });
};
// Adds a result to a kept recording, such as its score.
export const annotate = (blob, change) => {
  const take = takes.find((t) => t.blob === blob), d = day();
  if (take) store.set("day", { ...d, takes: (d.takes ?? []).map((t) => (idOf(t) === idOf(take) ? { ...t, ...change } : t)) });
};
export const wordsOf = (text) => text.split(/\s+/).filter(Boolean);
const FILLER = /^(um+|uh+|uhm+|erm+|hmm+|like|okay|so|yeah)$/;
// Words with something in them, which is what a minimum length is counted in.
export const solid = (text) => text.toLowerCase().split(/[^\p{L}\p{N}'’]+/u).filter((w) => w && !FILLER.test(w)).length;
export const textOf = (r) => r.lines.map((l) => l.text).join(" ");

/* ---------- Session clock: 30 minutes a day at most ---------- */
export const today = () => new Date().toLocaleDateString("en-CA");
export const dayName = (iso) => new Date(`${iso}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const day = () => { const d = store.get("day", {}); return d.date === today() ? d : { date: today(), done: [] }; };
// Viewing the report stops the clock. Starting another exercise continues it from the same place.
export function startClock() {
  const d = day(), now = Date.now();
  if (!d.started) store.set("day", { ...d, started: now });
  else if (d.ended) store.set("day", { ...d, started: d.started + now - d.ended, ended: undefined });
  tick();
}
export function markDone(id) { const d = day(); const done = [...new Set([...d.done, id])]; store.set("day", { ...d, done }); store.set("days", { ...store.get("days", {}), [d.date]: done.length }); tick(); }
export function tick() {
  const d = day();
  const end = d.ended ?? Date.now();
  const left = Math.max(0, 1800 - (d.started ? Math.floor((end - d.started) / 1000) : 0));
  $("clock").textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  $("clockBar").style.width = `${(left / 1800) * 100}%`;
}
/* ---------- Recording ---------- */
// The page a recording is running on, or null. app.js stays on that page until Stop is chosen.
export const recording = { at: null };
addEventListener("beforeunload", (e) => { if (recording.at !== null) e.preventDefault(); });
const color = (name) => getComputedStyle(document.body).getPropertyValue(name);
// Recordings made before the current way of counting fillers are left out when fillers are compared.
export const counted = (list) => list.filter((m) => m.rule === 2);
export const mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

// The numbers from the plan's tracking table, for one recording.
export function measure(r) {
  const text = textOf(r), words = wordsOf(text).length, minutes = Math.max(r.length / 60, 1 / 60);
  const sentences = text.split(/[.?!]+/).map((t) => wordsOf(t).length).filter(Boolean);
  const ends = r.lines.map((l) => /[.?!]["”’)]*$/.test(l.text));
  const mid = r.pauses.filter((p) => { const i = r.lines.findLastIndex((l) => l.end <= p.start + 0.05); return i >= 0 && !ends[i]; }).length;
  return { length: r.length, words, pace: words / minutes, wait: r.wait, mid, between: r.pauses.length - mid,
    fillers: fillersOf(r).length / minutes, rule: 2, // rule 1 counted every "like" and no "you know"
    short: Math.min(...sentences, Infinity), average: avg(sentences) ?? 0, long: Math.max(...sentences, 0) };
}

// While recording, the page stays where it is and a bar at the bottom holds the time, the level and Stop.
// "read" is the element to keep in view, for exercises that are read aloud. "hear" gets the live sound. "least" is the fewest words worth going on with. 0 is for single words, which are often not recognized: any voice will do.
export function recorder(label, onResult, { aim = 0, read = null, track = true, least = 1, hear, onStart } = {}) {
  const button = el("button", { textContent: label });
  const timer = el("div", { className: "timer" }), canvas = el("canvas", { width: 1040, height: 112 });
  canvas.setAttribute("aria-hidden", "true");
  const status = el("p", { className: "status" });
  status.setAttribute("role", "status");
  const spare = el("div", { className: "spare" }); // a recording that couldn't be used yet
  const box = el("div", { className: "rec" }, timer, canvas, button, status, spare);
  const pen = canvas.getContext("2d");
  let live = null, levels = [], top = 0.02;

  const draw = (level, time) => {
    top = Math.max(top * 0.999, level); // drawn against the loudest moment so far, because microphones differ
    levels = [...levels, Math.min(1, level / top)].slice(-130);
    pen.clearRect(0, 0, 1040, 112);
    pen.fillStyle = color("--level");
    levels.forEach((v, i) => pen.fillRect(i * 8, 56 - v * 50 - 1, 3, v * 100 + 2));
    timer.textContent = mmss(time) + (aim ? ` of ${mmss(aim)}` : "");
  };
  const gone = () => !box.isConnected || !box.offsetParent;

  async function start() {
    hush();
    hooks.quiet?.();
    document.querySelectorAll("audio").forEach((a) => a.pause());
    status.textContent = "Requesting microphone access";
    try { live = await startRecording(draw, hear); } catch (e) {
      console.error(e);
      status.textContent = e.name === "NotAllowedError"
        ? "Microphone access is blocked. Choose Allow if prompted, then record again. Otherwise, allow the microphone in your browser's site settings and reload."
        : e.name === "NotFoundError" ? "No microphone was found. Connect one and try again." : `Recording couldn't start: ${e.message || e}`;
      return;
    }
    if (gone()) { const late = live; live = null; status.textContent = ""; return void late.stop(); } // they left before allowing the microphone
    recording.at = location.hash;
    onStart?.();
    levels = []; top = 0.02;
    spare.replaceChildren();
    button.textContent = "Stop";
    status.textContent = "Recording";
    box.classList.add("live");
    // From the top, so the directions stay in view. Only a text too long for that is moved up.
    if (box.closest("#drill")) scrollTo(0, 0);
    if (read && read.getBoundingClientRect().bottom > innerHeight - 110) read.scrollIntoView({ block: read.offsetHeight > innerHeight - 180 ? "start" : "center" });
  }

  async function transcribe(blob) {
    button.textContent = "Processing";
    spare.replaceChildren();
    let result;
    try { result = await listen(blob, { onStep: (s) => (status.textContent = s) }); } catch (e) { console.warn(e); }
    if (result) { heard.set(blob, result); store.set("day", { ...day(), voiced: (day().voiced ?? 0) + result.length }); }
    if (gone()) { // they went elsewhere in the meantime, so the recording waits in the daily report
      keep(`Unfinished: ${label.replace(/^(Record|Start) /, "")}`, blob);
      button.textContent = label; status.textContent = "";
      return;
    }
    const n = result ? (least > 1 ? solid : (t) => wordsOf(t).length)(textOf(result)) : 0;
    button.textContent = "Record again";
    if (result) $("notice").hidden = !result.faint;
    if (result && (least ? n >= least : result.voice)) {
      status.textContent = "";
      if (track && OWN.includes(location.hash.slice(1))) veiled.set(blob, []);
      if (track) store.set("measures", [...store.get("measures", []), { date: today(), drill: location.hash.slice(1), ...measure(result) }].slice(-1000));
      return onResult(result, blob);
    }
    // Nothing is thrown away: the recording can be played, and transcribed again if that step failed.
    status.textContent = !result ? "Your recording is safe, but it couldn't be transcribed. Check your connection, then try again."
      : n ? `That was ${n} word${n === 1 ? "" : "s"}, not counting fillers. This step needs at least ${least}, so record a fuller answer.` : "No speech was detected. Play the recording to check your microphone, then record again.";
    spare.replaceChildren(el("audio", { controls: true, src: URL.createObjectURL(blob) }), ...(result ? [] : [btn("Try transcribing again", () => busy(() => transcribe(blob)))]));
  }

  // One thing at a time, with the keyboard focus kept on the button.
  async function busy(work) {
    button.disabled = true;
    try { await work(); } catch (e) { console.error(e); status.textContent = `Something went wrong: ${e.message || e}`; }
    button.disabled = false;
    if (box.isConnected && document.activeElement === document.body) button.focus({ preventScroll: true });
  }
  button.onclick = () => busy(async () => {
    if (!live) return start();
    const now = live;
    live = null;
    recording.at = null;
    box.classList.remove("live");
    await transcribe(await now.stop());
  });
  return box;
}

/* ---------- Review: timeline, transcript and the numbers for one recording ---------- */
// Review audio isn't part of the page, so it has to be stopped when the page changes or a recording starts.
let playing = null;
export const claim = (audio) => { if (playing !== audio) hush(); playing = audio; };
// The fillers in a scored answer stay unmarked until the speaker has listened for them, or asks to see them.
const OWN = ["organize", "real", "talk", "again"], veiled = new Map();
export const unveil = (blob) => { const boxes = veiled.get(blob) ?? []; veiled.delete(blob); boxes.forEach((f) => f()); };
const hush = () => { playing?.pause(); playing = null; };
addEventListener("hashchange", hush);
export function review(r, blob) {
  const audio = new Audio(URL.createObjectURL(blob)), fillers = fillersOf(r);
  const play = el("button", { className: "quiet", textContent: "Play" }), clock = el("span", { textContent: `0:00 of ${mmss(r.length)}` });
  const canvas = el("canvas"), head = el("i"), wave = el("div", { className: "wave" }, canvas, head);
  const go = (t) => { audio.currentTime = Math.max(0, t); audio.play().catch(() => {}); };
  const move = () => { head.style.left = `${(audio.currentTime / r.length) * 100}%`; clock.textContent = `${mmss(audio.currentTime)} of ${mmss(r.length)}`; const now = r.lines.findLastIndex((l) => l.start <= audio.currentTime + 0.05); box.querySelectorAll(".said button").forEach((b, i) => b.classList.toggle("on", !audio.paused && i === now)); if (!audio.paused) requestAnimationFrame(move); };
  play.onclick = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
  audio.onplay = () => { claim(audio); play.textContent = "Pause"; move(); };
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
    if (!veiled.has(blob)) for (const u of fillers) { pen.fillRect(x(u.at) - 1, 4, 2, h - 8); pen.fillRect(x(u.at) - 4, 4, 8, 4); }
  };
  new ResizeObserver(draw).observe(canvas);

  const lines = r.lines.flatMap((line, l) => {
    const before = l && r.pauses.find((p) => p.start >= r.lines[l - 1].end - 0.05 && p.end <= line.start + 0.05);
    const words = wordsOf(line.text), text = el("span");
    for (let i = 0; i < words.length; i++) {
      const f = fillers.find((x) => x.line === l && x.word === i);
      text.append(f ? el("mark", { textContent: words.slice(i, i + f.size).join(" ") }) : words[i], " ");
      if (f) i += f.size - 1;
    }
    return [before ? el("div", { className: "hush", textContent: `${secs(before.end - before.start)} pause` }) : null,
      el("button", { onclick: () => go(line.start), title: "Play from here" }, el("time", { textContent: mmss(line.start) }), text)].filter(Boolean);
  });
  const key = (c, text) => { const s = el("span", { textContent: text }); s.style.setProperty("--c", c); return s; };
  const keys = el("div", { className: "key" }), box = el("div", { className: "review" }, el("div", { className: "bar" }, play, clock), wave, keys, el("div", { className: "said" }, ...lines));
  const label = () => {
    const hidden = veiled.has(blob);
    box.classList.toggle("veiled", hidden);
    keys.replaceChildren(key("var(--pause)", `${r.pauses.length} pause${r.pauses.length === 1 ? "" : "s"}`), hidden ? btn("Show filler words", () => unveil(blob), true) : key("var(--um)", `${fillers.length} filler word${fillers.length === 1 ? "" : "s"}, approximate position`));
    draw();
  };
  veiled.get(blob)?.push(label);
  label();
  return box;
}
export function numbers(r, blind = false) {
  const m = measure(r);
  return stats([["Length", mmss(m.length)], ["Words", m.words], ["Words per minute", Math.round(m.pace)], ["Time to first word", secs(m.wait)],
    ["Pauses mid-sentence", m.mid], ["Pauses between sentences", m.between], ...(blind ? [] : [["Filler words per minute", m.fillers.toFixed(1)]]),
    ["Sentence length", `${Number.isFinite(m.short) ? m.short : 0} to ${m.long} words`]]);
}
export const stats = (rows) => el("dl", { className: "stats" }, ...rows.map(([k, v]) => el("div", {}, el("dt", { textContent: k }), el("dd", { textContent: v }))));
export const split = (left, right) => el("div", { className: "split" }, el("div", {}, ...left), el("div", {}, ...right));
export function table(head, rows, className = "") {
  const cell = (tag, c) => { const [v, k] = Array.isArray(c) ? c : [c]; return el(tag, { className: k ?? "" }, v); };
  return el("table", { className }, el("thead", {}, el("tr", {}, ...head.map((c) => cell("th", c)))), el("tbody", {}, ...rows.map((r) => {
    const line = el("tr", {}, ...r.map((c) => cell("td", c))), name = line.querySelector("td b")?.textContent;
    if (name) line.querySelectorAll("button").forEach((b) => b.setAttribute("aria-label", `${b.textContent}: ${name}`)); // so that ten "Open" buttons can be told apart
    return line;
  })));
}

/* ---------- One page for every drill: a title, the steps, and what to do now ---------- */
export function open(title) {
  startClock();
  warmUp();
  $("drillTitle").textContent = title;
}
// What to do now is always in this box, at the top of every step, and nowhere else. The title is the action.
export const directions = (names, n, title, hint) => el("header", { className: "do" },
  ...(names.length ? [el("ol", { className: "steps" }, ...names.map((t, i) => {
    const li = el("li", { className: i === n ? "on" : i < n ? "past" : "", textContent: t });
    if (i === n) li.setAttribute("aria-current", "step");
    return li;
  }))] : []), el("h2", { textContent: title }), ...(hint ? [el("p", { textContent: hint })] : []));
export function step(names, n, title, hint, ...rest) {
  hush();
  $("drillBody").replaceChildren(directions(names, n, title, hint), ...rest);
  scrollTo(0, 0);
  // Keyboard and screen reader users continue from the new step.
  const head = $("drillBody").querySelector(".do h2");
  if (document.activeElement === document.body) { head.tabIndex = -1; head.focus({ preventScroll: true }); }
}
export const row = (...kids) => el("div", { className: "row" }, ...kids);
export const btn = (text, onclick, quiet) => el("button", { textContent: text, onclick, className: quiet ? "quiet" : "" });
// A box for typing a sentence. The text wraps and the box grows downward, so everything written stays in view.
export function field(props) {
  const box = el("textarea", { rows: 1, ...props });
  if (!CSS.supports("field-sizing", "content")) {
    const fit = () => { box.style.height = "auto"; box.style.height = `${box.scrollHeight + 2}px`; };
    box.addEventListener("input", fit);
    new ResizeObserver(fit).observe(box);
  }
  return box;
}
export const said = (text) => el("blockquote", { textContent: text });
// app.js fills this in, because it knows the order of the exercises.
export const hooks = {};
export function finishDrill(id, ...more) {
  const first = !day().done.includes(id);
  markDone(id);
  return hooks.finished(id, first, more);
}
