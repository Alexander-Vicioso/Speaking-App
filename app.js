import { startRecording } from "./core/audio.js";
import { listen, SURE } from "./core/listen.js";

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
  if (page === "clarity") pickLine();
  if (page === "done") finish();
  scrollTo(0, 0);
}
addEventListener("hashchange", show);

/* ---------- Record button, used everywhere ---------- */
function recorder(label, onResult, options) {
  const button = el("button", { textContent: label });
  const canvas = el("canvas", { width: 600, height: 112 });
  canvas.setAttribute("aria-hidden", "true");
  const status = el("p", { className: "status dim" });
  status.setAttribute("role", "status");
  const box = el("div", { className: "rec" }, button, canvas, status);
  const pen = canvas.getContext("2d");
  let live = null, bars = [];

  const draw = (level, time) => {
    bars.push(Math.min(1, level * 7));
    bars = bars.slice(-75);
    pen.clearRect(0, 0, 600, 112);
    pen.fillStyle = "#ff5a3c";
    bars.forEach((b, i) => pen.fillRect(i * 8, 56 - b * 50 - 2, 5, b * 100 + 4));
    status.textContent = `Recording, ${Math.floor(time)} seconds`;
  };

  button.onclick = async () => {
    button.disabled = true;
    try {
      if (!live) {
        status.textContent = "Asking for your microphone";
        live = await startRecording(draw);
        button.textContent = "Stop";
        box.classList.add("live");
      } else {
        const blob = await live.stop();
        live = null;
        box.classList.remove("live");
        button.textContent = "Working on it";
        const result = await listen(blob, { ...options, onStep: (s) => (status.textContent = s) });
        status.textContent = result.lines.length ? "" : "I didn't hear any speech. Check that the right microphone is picked, then try again.";
        button.textContent = "Record again";
        if (result.lines.length) onResult(result, blob);
      }
    } catch (e) {
      console.error(e);
      live = null;
      box.classList.remove("live");
      button.textContent = label;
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
$("testRec").append(recorder("Record the script", showTest));

function playPart(audio, start, end) {
  audio.currentTime = Math.max(0, start - 0.4);
  audio.play().catch(() => {});
  clearTimeout(audio.stopper);
  audio.stopper = setTimeout(() => audio.pause(), (end - start + 0.8) * 1000);
}

function showTest(r, blob) {
  const audio = el("audio", { controls: true, src: URL.createObjectURL(blob) });
  const ums = r.ums.filter((u) => u.confidence >= SURE).map((u) => ({ ...u, wrong: false }));
  const verdict = el("p", { className: "verdict" });
  const said = el("input", { type: "number", min: 0, max: 40, value: 10, id: "said" });
  const heard = el("div", { className: "heard" });

  const judge = () => {
    const wrong = ums.filter((u) => u.wrong).length, right = ums.length - wrong, total = Number(said.value) || 0;
    const pass = right >= total * 0.7 && wrong <= 2;
    verdict.textContent = r.umError ? "The um catcher didn't load, so this run doesn't count."
      : `Caught ${right} of ${total}, ${wrong} false alarm${wrong === 1 ? "" : "s"}. ${pass ? "That passes." : "That doesn't pass."}`;
  };
  said.oninput = judge;

  // Words, ums and pauses in the order they happened
  r.lines.forEach((line, i) => {
    const before = i ? r.pauses.find((p) => p.start >= r.lines[i - 1].end - 0.05 && p.end <= line.start + 0.05) : null;
    if (before) {
      const len = before.end - before.start;
      const gap = el("span", { className: "gap", textContent: secs(len), title: `Pause at ${secs(before.start)}` });
      gap.style.width = `${Math.min(220, 40 + len * 40)}px`;
      heard.append(gap);
    }
    const words = line.text.split(/\s+/).filter(Boolean);
    const next = r.lines[i + 1]?.start ?? Infinity;
    const mine = ums.filter((u) => (i === 0 || u.start >= line.start - 0.1) && u.start < next - 0.1);
    const slots = mine.map((u) => {
      const at = Math.round(((u.start - line.start) / Math.max(0.1, line.end - line.start)) * words.length);
      // If Moonshine also wrote the um down, show it once.
      const same = words.findIndex((w, j) => Math.abs(j - at) <= 4 && /^(um+|uh+|uhm+|erm|hmm+)\W*$/i.test(w));
      if (same >= 0) words[same] = "";
      return [same >= 0 ? same : Math.max(0, Math.min(words.length, at)), u];
    });
    for (let j = 0; j <= words.length; j++) {
      for (const [, u] of slots.filter(([at]) => at === j)) {
        const chip = el("button", { className: "um", textContent: "um", title: `At ${secs(u.start)}` });
        chip.onclick = () => {
          playPart(audio, u.start, u.end);
          tools.replaceChildren(`At ${secs(u.start)}: `, el("button", {
            className: "quiet", textContent: u.wrong ? "It was an um" : "That wasn't an um",
            onclick: () => { u.wrong = !u.wrong; chip.classList.toggle("no", u.wrong); tools.replaceChildren(); judge(); },
          }));
        };
        heard.append(chip);
      }
      if (words[j]) heard.append(` ${words[j]} `);
    }
  });

  const tools = el("div", { className: "row" });
  const copy = el("button", { textContent: "Copy my result" });
  copy.onclick = async () => {
    const text = [
      `HEARING TEST ${new Date().toLocaleString()}`,
      navigator.userAgent,
      verdict.textContent,
      `Length ${secs(r.length)}, started after ${secs(r.wait)}, pauses: ${r.pauses.length}`,
      `Words heard: ${r.lines.map((l) => l.text).join(" / ")}`,
      `Pauses: ${r.pauses.map((p) => `${secs(p.start)} for ${secs(p.end - p.start)}`).join(", ") || "none"}`,
      `Every um candidate (counted from ${SURE}): ${r.ums.map((u) => `${secs(u.start)} at ${u.confidence.toFixed(2)}`).join(", ") || "none"}`,
      `Marked as false alarms: ${ums.filter((u) => u.wrong).map((u) => secs(u.start)).join(", ") || "none"}`,
      r.umError ? `Um catcher error: ${r.umError}` : "",
    ].filter(Boolean).join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
    catch { tools.replaceChildren(el("textarea", { value: text, readOnly: true })); }
  };

  $("testOut").replaceChildren(
    verdict,
    el("p", { textContent: "Click each um to hear it. If it wasn't one, mark it. That's how we count false alarms." }),
    heard, tools,
    el("div", { className: "facts" },
      el("div", {}, el("b", { textContent: secs(r.wait) }), "before you started"),
      el("div", {}, el("b", { textContent: r.pauses.length }), `pause${r.pauses.length === 1 ? "" : "s"} over half a second`),
      el("div", {}, el("b", { textContent: secs(r.length) }), "recorded")),
    el("label", { htmlFor: "said", textContent: "How many ums did you really say?" }), said,
    audio, copy,
    el("p", { className: "dim", textContent: "The recording stays in this tab and is gone when you close it." }));
  judge();
}

/* ---------- Today ---------- */
const DRILLS = [
  ["Clarity", "Read a line and fix the words it misheard", "#clarity"],
  ["Words", "Starts with your word: ad hominem"],
  ["Stretch and Cut", "Make an idea longer, then cut it back"],
  ["Organize It", "Point, reason, example, point, then pushback"],
  ["Talk", "Arrives Wednesday"],
  ["Say It Again", "Arrives Wednesday"],
];
for (const [name, what, link] of DRILLS)
  $("plan").append(el("li", { className: link ? "" : "later" },
    el("div", {}, el("b", { textContent: name }), what),
    link ? el("a", { className: "go", href: link, textContent: "Open" }) : el("span", { className: "tag", textContent: "Not built yet" })));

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
const marked = (words, bad) => el("p", { className: "line" },
  ...words.flatMap((w, i) => [bad.has(i) ? el("span", { className: "miss", textContent: w }) : w, " "]));

function pickLine() {
  takes = [];
  const lines = store.get("lines", []);
  const text = el("textarea", { id: "lineText" }), who = el("input", { id: "lineWho" });
  const add = el("button", { textContent: "Use this line" });
  add.onclick = () => {
    if (!text.value.trim()) { text.focus(); return; }
    const line = { text: text.value.trim(), who: who.value.trim() || "You" };
    store.set("lines", [line, ...lines.filter((l) => l.text !== line.text)].slice(0, 50));
    readLine(line);
  };
  const list = [...lines, STAND_IN].map((l) => el("div", {},
    el("p", { className: "line", textContent: l.text }),
    el("div", { className: "row" }, el("button", { textContent: "Read this one", onclick: () => readLine(l) }), el("span", { className: "dim", textContent: l.who }))));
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
  const step = (title, hint, ...rest) => { body.replaceChildren(el("h2", { textContent: title }), el("p", { textContent: hint }), ...rest); body.scrollIntoView({ block: "nearest" }); };
  const keep = (name, blob) => { takes = takes.filter((t) => t.name !== name); takes.push({ name, blob }); };
  const quick = { wantUms: false };

  step("Read it once", "Your normal voice and speed.", el("p", { className: "line", textContent: line.text }),
    recorder("Record", (r, blob) => { keep("First read", blob); guess(missed(words, heardWords(r))); }, quick));

  // Alexander judges first, then the app shows what it heard.
  function guess(first) {
    const mine = new Set();
    const chips = words.map((w, i) => {
      const b = el("button", { className: "word", textContent: w });
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => { mine.has(i) ? mine.delete(i) : mine.add(i); b.setAttribute("aria-pressed", String(mine.has(i))); };
      return b;
    });
    const audio = el("audio", { controls: true, src: URL.createObjectURL(takes.at(-1).blob) });
    step("You judge first", "Listen back and tap any word that came out unclear.", audio,
      el("div", { className: "line" }, ...chips),
      el("div", { className: "row" }, el("button", { textContent: "Show what it heard", onclick: () => compare(first, mine) })));
  }

  function compare(first, mine) {
    const work = new Set([...first, ...mine]), both = [...first].filter((i) => mine.has(i)).length;
    if (!work.size) {
      step("It heard every word", "You didn't mark any either, so there's nothing to exaggerate.", marked(words, first), again(), done());
      return;
    }
    step(`It misheard ${first.size} of ${words.length} words`, `You marked ${mine.size}, and ${both} matched. The app can mishear a word you said fine, so trust your ear too.`,
      marked(words, first),
      el("h2", { textContent: "Now exaggerate these" }),
      el("p", { textContent: "Say the whole line and stretch every sound in the marked words. It should feel silly." }),
      marked(words, work),
      recorder("Record it exaggerated", (_, blob) => { keep("Exaggerated", blob); normal(first, work); }, quick));
  }

  function normal(first, work) {
    step("Now say it normally", "Keep the shape of those words and drop the silliness.", marked(words, work),
      recorder("Record it normally", (r, blob) => {
        keep("Normal", blob);
        const last = missed(words, heardWords(r));
        step(`Misheard ${first.size} before, ${last.size} now`, "One line can't prove you improved. It shows which words to watch.", marked(words, last), again(), done());
      }, quick));
  }
  const again = () => el("div", { className: "row" }, el("button", { className: "quiet", textContent: "Same line again", onclick: () => readLine(line) }), el("button", { className: "quiet", textContent: "Another line", onclick: pickLine }));
  const done = () => el("div", { className: "row" }, el("a", { className: "go", href: "#done", textContent: "Finish the session" }));
}

/* ---------- End of session ---------- */
function finish() {
  $("doneLine").textContent = takes.length ? "One drill done. The others join this session as you approve each one." : "Nothing recorded yet this session.";
  $("playback").replaceChildren(...(takes.length
    ? takes.map((t) => el("div", {}, el("b", { textContent: t.name }), el("audio", { controls: true, src: URL.createObjectURL(t.blob) })))
    : [el("p", { textContent: "Do a rep first, then your recordings show up here." })]));
}

show();
