// Breath and stamina: a warm-up, planned breaths in a passage, then one idea per breath in your own words.
// The app hears pauses. It can't hear whether a breath was taken, so it never says that it did.
import { el, store, today, dayName, wordsOf, keep, recorder, review, open, step as show, row, btn, table, secs, finishDrill } from "../core/ui.js";
import { wordsIn, choose } from "../core/match.js";
import { PASSAGES } from "./passages.js";
import { MORE_PASSAGES } from "../content/library.js";
import { quote, barred, landed } from "./technique.js";
import { pick } from "./organize.js";

const PACE = 165 / 60, LONG = 5; // words a second, and the seconds after which a stretch is long for one breath
const note = (mode) => store.set("modes", { ...store.get("modes", {}), [mode]: today() });
const MODES = [
  ["marks", "Planned breaths", "Mark where to breathe in a passage, then read it that way", () => marks()],
  ["ideas", "One idea, one breath", "Speak freely, and breathe only when an idea is complete", () => ideas()],
  ["warm", "Voice warm-up", "Two and a half gentle minutes before you practice. Nothing is recorded", () => warmup()],
];
// Planned breaths come first, and alternate with free speech after that.
const suggested = () => (store.get("modes", {}).marks && Math.floor(new Date().setHours(12) / 864e5) % 2 ? "ideas" : "marks");

export function breath() {
  open("Breath and Stamina");
  const last = store.get("modes", {}), now = suggested();
  const rows = table(["Mode", ["Last practiced", "opt"], ["", "num"]], MODES.map(([id, name, what, run]) => [
    el("div", {}, el("b", { textContent: name }), el("small", { textContent: id === now ? `${what}. Suggested today.` : `${what}.` })), [last[id] ? dayName(last[id]) : "Not yet", "opt dim"], [btn("Open", run, id !== now), "num"]]), "list modes");
  show([], 0, "Choose one mode", "One is enough for a session. Today's suggestion is highlighted.", rows);
  [...rows.tBodies[0].rows].forEach((r, i) => r.classList.toggle("now", MODES[i][0] === now));
}
const done = (mode, again) => { note(mode); return finishDrill("breath", btn("Repeat", again, true), btn("Other modes", breath, true)); };

/* ---------- Warm-up: adapted from a 13-minute routine tested with teachers, shortened ---------- */
const WARM = [
  [25, "Let the air out on a long, quiet “sss”", "Shoulders loose. Let the next breath come in by itself, then repeat."],
  [30, "Hum softly on “mmm”", "Easy volume, lips barely touching. You may feel a buzz around your lips and nose."],
  [35, "Slide the hum up and down", "Or trill your lips while you slide. Stay where it feels easy, and never push for the highest or lowest note."],
  [30, "Hold “zzz” for about five seconds at a time", "Steady and gentle. Stop each one before you run out of air."],
  [30, "Count from one to ten at talking volume", "Breathe after five. Repeat until the time is up."],
];
export function warmup() {
  open("Breath and Stamina");
  let timer = 0;
  const run = (n) => {
    clearInterval(timer);
    if (n === WARM.length) {
      note("warm");
      show(WARM.map((_, i) => `${i + 1}`), n, "Warm-up done", "Start your session while your voice is easy. If speaking ever hurts, stop for the day.", row(el("a", { className: "go", href: "#home", textContent: "Go to today's session" }), btn("Other modes", breath, true)));
      return;
    }
    const [length, title, hint] = WARM[n], left = el("div", { className: "count", textContent: length }), until = Date.now() + length * 1000;
    show(WARM.map((_, i) => `${i + 1}`), n, title, hint, left, row(btn("Skip to the next one", () => run(n + 1), true)));
    timer = setInterval(() => {
      if (!left.isConnected || !left.offsetParent) return clearInterval(timer); // they left
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      left.textContent = s;
      if (!s) run(n + 1);
    }, 250);
  };
  show([], 0, "Warm up for two and a half minutes", "Five gentle sounds, one after another. Nothing is recorded, and nothing should feel like effort.", row(btn("Start warm-up", () => run(0)), btn("Other modes", breath, true)));
}

/* ---------- Planned breaths ---------- */
const library = [...PASSAGES, ...MORE_PASSAGES].filter((x) => { const n = wordsOf(x.text).length; return n >= 45 && n <= 110; });
function marks(skip = 0) {
  const line = library[(Math.floor(new Date().setHours(12) / 864e5) * 3 + skip) % library.length], words = wordsIn(line.text), plan = new Set(), steps = ["Plan", "Read", "Results"], step = (...a) => show(steps, ...a);
  const said = el("p", { className: "dim" });
  said.setAttribute("role", "status");
  let warned = "";
  step(0, "Mark where you will breathe", "Select the last word of each idea. Aim for a breath about every 10 words, before you need it.", choose(words, plan), el("p", { className: "note", textContent: line.who }), row(btn("Continue", () => {
    plan.delete(words.length - 1);
    const ends = [...plan].sort((a, b) => a - b), parts = [...ends, words.length - 1].map((e, i) => [i ? ends[i - 1] + 1 : 0, e]), long = parts.filter(([a, b]) => (b - a + 1) / PACE > LONG + 1);
    const key = ends.join();
    if (!ends.length) { said.textContent = "Select at least one word."; return; }
    if (long.length && warned !== key) { // said once, then it is their choice
      warned = key;
      said.textContent = `${long.length === 1 ? "One stretch is" : `${long.length} stretches are`} long for one breath: ${long.slice(0, 3).map(([a, b]) => `“${words.slice(a, a + 4).join(" ")}…” takes about ${Math.round((b - a + 1) / PACE)} seconds`).join(", ")}. Add a breath, or continue as it is.`;
      return;
    }
    read();
  }), btn("Another passage", () => marks(skip + 1), true)), said);

  function read() {
    const text = barred(words, plan);
    step(1, "Read, and breathe at every bar", "Stop fully and let the air in quietly, through a loose throat. Don't fill up, just take what the next phrase needs.", text, recorder("Record", (r, blob) => {
      keep("Breath and Stamina: planned breaths", blob, quote(line));
      const got = landed(words, plan, r);
      step(2, "Did you reach every bar with air to spare?", "Play it back, then answer.", review(r, blob), row(...["Yes", "Most of them", "No, I ran short"].map((t, i) => btn(t, () => results(r, blob, got, i), true))));
    }, { track: false, read: text }));
  }
  function results(r, blob, got, felt) {
    const missed = plan.size - got.hit;
    step(2, `You paused at ${got.hit} of ${plan.size} planned breaths`, felt === 2 ? "Running short usually means the breath came too late. Add a bar inside your longest stretch and read it again." : missed > 0 ? "Read it again and stop fully at the bars you ran through." : "Every breath landed where the idea ended. Take that into your own words next.",
      table(["", ["Result", "num"]], [["Pauses at a bar", [`${got.hit} of ${plan.size}`, "num"]], ["Pauses elsewhere", [got.extra, "num"]], ["Average pause", [secs(got.mean), "num"]]]),
      el("p", { className: "note", textContent: "The app hears silences of half a second or more. It can't tell whether you took a breath in one, so that part is yours to judge." }), row(btn("Read it again", read, true), btn("Now in your own words", () => ideas(), true)), done("marks", () => marks(skip)));
  }
}

/* ---------- One idea, one breath: free speech that gets longer only while it stays easy ---------- */
const LENGTHS = [20, 30, 45, 60, 90, 120];
function ideas(q = pick()) {
  const state = store.get("stamina", { level: 1, easy: 0 }), aim = LENGTHS[state.level], steps = ["Speak", "Check", "Results"], text = el("p", { className: "ask", textContent: q });
  show(steps, 0, `Speak for about ${aim} seconds, one idea per breath`, "Say one complete idea. Stop. Breathe. Only then start the next one. Silence between ideas sounds calm, not lost.", text, row(btn("Another question", () => ideas(pick(q)), true)),
    recorder("Start recording", (r, blob) => {
      keep("Breath and Stamina: one idea, one breath", blob, q);
      show(steps, 1, "How did that feel?", "This sets the length of your next one, so answer honestly.", review(r, blob), row(btn("Easy", () => next(r, blob, "easy"), true), btn("I ran out of breath", () => next(r, blob, "short"), true), btn("My voice got tired", () => next(r, blob, "tired"), true)));
    }, { aim, read: text, least: 10 }));

  function next(r, blob, felt) {
    // Longer after two easy rounds at the full length, shorter after a tired one.
    const full = r.length >= aim * 0.8, easy = felt === "easy" && full ? state.easy + 1 : 0, up = easy >= 2 && state.level < LENGTHS.length - 1;
    const level = up ? state.level + 1 : felt === "tired" ? Math.max(0, state.level - 1) : state.level;
    store.set("stamina", { level, easy: up ? 0 : easy });
    const closed = r.pauses.filter((p) => { const i = r.lines.findLastIndex((l) => l.end <= p.start + 0.05); return i >= 0 && /[.?!,;:]["”’)]*$/.test(r.lines[i].text); }).length;
    const hint = felt === "short" ? "Breathe sooner, not deeper. People take a breath about every four to five seconds in free speech, so shorter ideas are normal." : felt === "tired" ? "Stop here and rest your voice in silence for ten minutes. The next one will be shorter." : up ? `Two easy rounds, so the next one is ${LENGTHS[level]} seconds.` : full ? "One more easy round at this length moves you up." : `Speak for the full ${aim} seconds before the length goes up.`;
    show(steps, 2, r.pauses.length ? `${closed} of ${r.pauses.length} pauses came after a finished idea` : "No pauses were long enough to hear", r.pauses.length ? hint : `Stop fully between ideas, for at least half a second. ${felt === "tired" ? "Rest first." : ""}`,
      review(r, blob), el("p", { className: "note", textContent: "Where an idea ends is judged from the transcript's punctuation, so treat the count as approximate." }), done("ideas", () => ideas()));
  }
}
