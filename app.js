import { startRecording } from "./core/audio.js";
import { listen } from "./core/listen.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const secs = (n) => `${n.toFixed(1)}s`;
let takes = []; // this session's recordings, kept in memory only

/* ---------- Pages ---------- */
const pages = ["home", "clarity", "done", "hearing"];
function show() {
  const page = pages.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
  for (const p of pages) $(p).hidden = p !== page;
  for (const a of document.querySelectorAll("nav a")) {
    const on = a.hash === `#${page}` || (a.hash === "#home" && page !== "hearing");
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  }
  if (page === "home") drawCourt();
  if (page === "clarity") { startClock(); pickLine(); }
  if (page === "done") finish();
  scrollTo(0, 0);
}
addEventListener("hashchange", show);

const BALL = `<svg viewBox="0 0 100 100" fill="none" stroke="#3a0a21" stroke-width="3" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#f26419"/><path d="M50 3v94M3 50h94M17 17c20 18 20 48 0 66M83 17c-20 18-20 48 0 66"/></svg>`;
const STOP = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#3a0a21"/><rect x="33" y="33" width="34" height="34" rx="4" fill="#fff"/></svg>`;

/* ---------- Session clock: 30 minutes a day at most ---------- */
const today = () => new Date().toLocaleDateString("en-CA");
const day = () => { const d = store.get("day", {}); return d.date === today() ? d : { date: today(), done: [] }; };
function startClock() { const d = day(); if (!d.started) store.set("day", { ...d, started: Date.now() }); tick(); }
function markDone(id) { const d = day(); store.set("day", { ...d, done: [...new Set([...d.done, id])] }); tick(); }
function tick() {
  const d = day(), open = DRILLS.filter((x) => x.open);
  const end = d.ended ?? Date.now();
  const left = Math.max(0, 1800 - (d.started ? Math.floor((end - d.started) / 1000) : 0));
  $("clock").textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  $("spots").textContent = `${open.filter((x) => d.done.includes(x.id)).length}/${open.length}`;
}
setInterval(tick, 1000);

/* ---------- The ball: press it to record, used everywhere ---------- */
function recorder(label, onResult) {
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
  let live = null, bars = [];

  const draw = (level, time) => {
    bars.push(Math.min(1, level * 7));
    bars = bars.slice(-75);
    pen.clearRect(0, 0, 600, 112);
    pen.fillStyle = "#f26419";
    bars.forEach((b, i) => pen.fillRect(i * 8, 56 - b * 50 - 2, 5, b * 100 + 4));
    lead.textContent = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, "0")}`;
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

/* ---------- Hearing test ---------- */
// The one script Claude may write. It tests the tools and isn't practice.
// "umbrella", "drummer", "summer" and "another" are there to tempt a false alarm.
const SCRIPT = [
  "So last summer I um left my umbrella on the train, and I um went back to look for it.", null,
  "The man at the desk um said another person had um picked it up. He was a drummer, um, with a very loud van.", null,
  "I um called him twice. The second time um he answered, and we um met near the station. He gave it back, um, and it was raining, so um that worked out.",
];
for (const part of SCRIPT) {
  if (part === null) { $("script").append(el("i", { title: "Stop for two seconds" })); continue; }
  for (const bit of part.split(/\b(um)\b/)) $("script").append(bit === "um" ? el("b", { textContent: "um" }) : bit);
}
$("testRec").append(recorder("Record the script", (r, blob) => showTest(r, blob, 10)));
$("freeRec").append(recorder("Record yourself talking", (r, blob) => showTest(r, blob, null)));

function playPart(audio, at) {
  audio.currentTime = Math.max(0, at - 1.5);
  audio.play().catch(() => {});
  clearTimeout(audio.stopper);
  audio.stopper = setTimeout(() => audio.pause(), 3000);
}

// planted: how many ums the script had, or null for free talk, where Alexander counts first.
function showTest(r, blob, planted) {
  const audio = el("audio", { controls: true, src: URL.createObjectURL(blob) });
  const ums = r.ums.map((u) => ({ ...u, wrong: false }));
  const verdict = el("p", { className: "verdict" });
  const said = el("input", { type: "number", min: 0, max: 200, value: planted ?? "", id: "said" });
  const heard = el("div", { className: "heard" }), tools = el("div", { className: "row" });

  const judge = () => {
    const wrong = ums.filter((u) => u.wrong).length, right = ums.length - wrong, total = Number(said.value);
    if (said.value === "") { verdict.textContent = "Your count first"; return; }
    const pass = right >= total * 0.7 && wrong <= 2;
    verdict.textContent = `Caught ${right} of ${total}, ${wrong} false alarm${wrong === 1 ? "" : "s"}. ${pass ? "That passes." : "That doesn't pass."}`;
  };

  r.lines.forEach((line, l) => {
    const before = l ? r.pauses.find((p) => p.start >= r.lines[l - 1].end - 0.05 && p.end <= line.start + 0.05) : null;
    if (before) {
      const len = before.end - before.start;
      const gap = el("span", { className: "gap", textContent: secs(len), title: `Pause at ${secs(before.start)}` });
      gap.style.width = `${Math.min(220, 40 + len * 40)}px`;
      heard.append(gap);
    }
    line.text.split(/\s+/).filter(Boolean).forEach((w, i) => {
      const u = ums.find((x) => x.line === l && x.word === i);
      if (!u) { heard.append(` ${w} `); return; }
      const chip = el("button", { className: "um", textContent: u.text, title: `Around ${secs(u.at)}` });
      chip.onclick = () => {
        playPart(audio, u.at);
        tools.replaceChildren(`Around ${secs(u.at)}: `, el("button", {
          className: "quiet", textContent: u.wrong ? "It was an um" : "That wasn't an um",
          onclick: () => { u.wrong = !u.wrong; chip.classList.toggle("no", u.wrong); tools.replaceChildren(); judge(); },
        }));
      };
      heard.append(chip);
    });
  });

  const copy = el("button", { textContent: "Copy my result" });
  copy.onclick = async () => {
    const text = [
      `HEARING TEST, ${planted === null ? "FREE TALK" : "SCRIPT"}, ${new Date().toLocaleString()}`,
      navigator.userAgent,
      verdict.textContent,
      `Length ${secs(r.length)}, started after ${secs(r.wait)}, pauses: ${r.pauses.length}`,
      `Words heard: ${r.lines.map((l) => l.text).join(" / ")}`,
      `Pauses: ${r.pauses.map((p) => `${secs(p.start)} for ${secs(p.end - p.start)}`).join(", ") || "none"}`,
      `Marked as false alarms: ${ums.filter((u) => u.wrong).map((u) => secs(u.at)).join(", ") || "none"}`,
    ].join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
    catch { tools.replaceChildren(el("textarea", { value: text, readOnly: true })); }
  };

  const rest = el("div", {},
    el("p", { textContent: "Click an um to hear that moment. If it wasn't one, mark it." }),
    heard, tools,
    el("div", { className: "facts" },
      el("div", {}, el("b", { textContent: secs(r.wait) }), "before you started"),
      el("div", {}, el("b", { textContent: r.pauses.length }), `pause${r.pauses.length === 1 ? "" : "s"} over half a second`),
      el("div", {}, el("b", { textContent: secs(r.length) }), "recorded")),
    copy);
  const reveal = () => { rest.hidden = said.value === ""; judge(); };
  said.onchange = reveal;
  if (planted !== null) said.oninput = judge;
  $("testOut").replaceChildren(verdict,
    el("label", { htmlFor: "said", textContent: planted === null ? "Listen back. How many ums and uhs did you say? Type it, then press Enter." : "How many ums did you really say?" }), said, audio, rest,
    el("p", { className: "dim", textContent: "The recording stays in this tab and is gone when you close it." }));
  reveal();
  $("testOut").scrollIntoView({ block: "start" });
}

/* ---------- The court ---------- */
// x and y are percentages of the court. Spots go around the arc, then to the free-throw line.
const DRILLS = [
  { id: "clarity", name: "Clarity", x: 13, y: 17, open: true },
  { id: "words", name: "Words", x: 15, y: 53, when: "Tuesday" },
  { id: "stretch", name: "Stretch and Cut", x: 34, y: 80, when: "Tuesday" },
  { id: "organize", name: "Organize It", x: 66, y: 80, when: "Tuesday" },
  { id: "talk", name: "Talk", x: 85, y: 53, when: "Wednesday" },
  { id: "again", name: "Say It Again", x: 87, y: 17, when: "Wednesday" },
  { id: "strong", name: "Strong Sentences", x: 50, y: 33, when: "Sunday", key: true },
];
function drawCourt() {
  const done = day().done;
  document.querySelectorAll(".spot").forEach((s) => s.remove());
  for (const d of DRILLS) {
    const did = done.includes(d.id);
    const spot = el(d.open ? "a" : "div", { className: `spot ${did ? "done" : d.open ? "open" : ""} ${d.key ? "key" : ""}` },
      el("i", { innerHTML: d.open ? BALL : "" }), el("b", { textContent: d.name }), did ? "Done, go again" : d.open ? "Start here" : d.when);
    if (d.open) spot.href = `#${d.id}`;
    spot.style.left = `${d.x}%`;
    spot.style.top = `${d.y}%`;
    $("court").append(spot);
  }
}

/* ---------- Clarity ---------- */
const STAND_IN = { text: "The world will little note, nor long remember what we say here, but it can never forget what they did here.", who: "Abraham Lincoln, Gettysburg Address, 1863" };
const plain = (w) => w.toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}]/gu, "");

// Lines up what was meant with what was heard and returns the positions that were missed.
function missed(target, heard) {
  const a = target.map(plain), b = heard.map(plain).filter(Boolean);
  const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = new Set();
  for (let i = 0, j = 0; i < a.length; ) {
    if (j < b.length && a[i] === b[j]) { i++; j++; }
    else if (j < b.length && t[i][j + 1] >= t[i + 1][j]) j++;
    else { if (a[i]) out.add(i); i++; }
  }
  return out;
}
// A shot chart for the line. A ring is a make, a cross is a miss.
const marked = (words, bad) => el("div", { className: "shots" },
  ...words.map((w, i) => {
    const s = el("span", { className: bad.has(i) ? "miss" : "", textContent: w });
    if (bad.has(i)) s.title = "Missed";
    return s;
  }));
const STEPS = ["Read", "Judge", "Exaggerate", "Normal"];
const onStep = (n) => $("steps").replaceChildren(...STEPS.map((t, i) => {
  const li = el("li", { className: i === n ? "on" : i < n ? "past" : "", textContent: t });
  if (i === n) li.setAttribute("aria-current", "step");
  return li;
}));

function pickLine() {
  takes = [];
  onStep(-1);
  const lines = store.get("lines", []);
  const text = el("textarea", { id: "lineText" }), who = el("input", { id: "lineWho" });
  const add = el("button", { textContent: "Use this line" });
  add.onclick = () => {
    if (!text.value.trim()) { text.focus(); return; }
    const line = { text: text.value.trim(), who: who.value.trim() || "You" };
    store.set("lines", [line, ...lines.filter((l) => l.text !== line.text)].slice(0, 50));
    readLine(line);
  };
  const list = [...lines, STAND_IN].map((l) => el("div", { className: "pick" },
    el("p", { className: "line", textContent: l.text }),
    el("div", { className: "row" }, el("button", { textContent: "Take this line", onclick: () => readLine(l) }), el("span", { className: "dim", textContent: l.who }))));
  $("clarityBody").replaceChildren(
    el("h2", { textContent: "Pick a line" }), ...list,
    el("h2", { textContent: "Add a line" }),
    el("p", { textContent: "From a real speaker's transcript, or something you said yourself." }),
    el("label", { htmlFor: "lineText", textContent: "The line" }), text,
    el("label", { htmlFor: "lineWho", textContent: "Who said it" }), who,
    el("div", { className: "row" }, add));
}

function readLine(line) {
  const words = line.text.split(/\s+/);
  const heardWords = (r) => r.lines.flatMap((l) => l.text.split(/\s+/));
  const body = $("clarityBody");
  const step = (n, title, hint, ...rest) => { onStep(n); body.replaceChildren(el("h2", { textContent: title }), el("p", { textContent: hint }), ...rest); scrollTo(0, 0); };
  const keep = (name, blob) => { takes = takes.filter((t) => t.name !== name); takes.push({ name, blob }); };

  step(0, "Read it once", "Your normal voice and speed.", el("p", { className: "line", textContent: line.text }),
    recorder("Record", (r, blob) => { keep("First read", blob); guess(missed(words, heardWords(r))); }));

  // Alexander judges first, then the app shows what it heard.
  function guess(first) {
    const mine = new Set();
    const chips = words.map((w, i) => {
      const b = el("button", { textContent: w });
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => { mine.has(i) ? mine.delete(i) : mine.add(i); b.setAttribute("aria-pressed", String(mine.has(i))); };
      return b;
    });
    const audio = el("audio", { controls: true, src: URL.createObjectURL(takes.at(-1).blob) });
    step(1, "You judge first", "Listen back and tap any word that came out unclear.", audio,
      el("div", { className: "shots" }, ...chips),
      el("div", { className: "row" }, el("button", { textContent: "Show what it heard", onclick: () => compare(first, mine) })));
  }

  function compare(first, mine) {
    const work = new Set([...first, ...mine]), both = [...first].filter((i) => mine.has(i)).length;
    if (!work.size) {
      step(4, "It heard every word", "You didn't mark any either, so there's nothing to exaggerate.", marked(words, first), again(), done());
      return;
    }
    step(2, `${words.length - first.size} of ${words.length} words landed`, `You marked ${mine.size}, and ${both} matched. The app can mishear a word you said fine, so trust your ear too.`,
      marked(words, first),
      el("h2", { textContent: "Now exaggerate these" }),
      el("p", { textContent: "Say the whole line and stretch every sound in the marked words. It should feel silly." }),
      marked(words, work),
      recorder("Record it exaggerated", (_, blob) => { keep("Exaggerated", blob); normal(first, work); }));
  }

  function normal(first, work) {
    step(3, "Now say it normally", "Keep the shape of those words and drop the silliness.", marked(words, work),
      recorder("Record it normally", (r, blob) => {
        keep("Normal", blob);
        const last = missed(words, heardWords(r));
        step(4, `${words.length - first.size} landed before, ${words.length - last.size} now`, "One line can't prove you improved. It shows which words to watch.", marked(words, last), again(), done());
      }));
  }
  const again = () => el("div", { className: "row" }, el("button", { className: "quiet", textContent: "Same line again", onclick: () => readLine(line) }), el("button", { className: "quiet", textContent: "Another line", onclick: pickLine }));
  const done = () => markDone("clarity") ?? el("div", { className: "row" }, el("a", { className: "go", href: "#done", textContent: "Finish the session" }));
}

/* ---------- End of session ---------- */
function finish() {
  const did = day().done.length > 0;
  if (did) { const d = day(); store.set("day", { ...d, ended: d.ended ?? Date.now() }); tick(); }
  $("doneTitle").textContent = did ? "That's the lap." : "No reps yet";
  $("doneLine").textContent = did ? "Every open spot is done for today. More spots open as you approve each drill." : "Take one line at Clarity and your recordings show up here.";
  $("playback").replaceChildren(...(takes.length
    ? takes.map((t) => el("div", {}, el("b", { textContent: t.name }), el("audio", { controls: true, src: URL.createObjectURL(t.blob) })))
    : [el("p", { textContent: "No recordings in this tab." })]));
}

tick();
show();
