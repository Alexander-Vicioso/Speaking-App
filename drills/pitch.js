// Pitch control: a real line with a live signal, the same line with the stress moved, then your own words with no signal.
// The signal follows Hincks and Edlund (2009), who gave speakers a live display of how much their pitch moved, not a melody to copy.
import { el, store, today, dayName, wordsOf, keep, annotate, recorder, review, open, step as show, row, btn, field, table, finishDrill } from "../core/ui.js";
import { wordsIn, align, marked } from "../core/match.js";
import { decode } from "../core/audio.js";
import { features, FLAT, LIVELY } from "../core/delivery.js";
import { emphasis } from "../core/emphasis.js";
import { signal } from "../core/signal.js";
import { allVoices } from "./passages.js";
import { pick } from "./organize.js";

const STEPS = ["Read", "First stress", "Second stress", "Listen", "Own words", "Compare"], step = (...a) => show(STEPS, ...a);
// Published lines that change meaning when the stress moves.
const FIRST = ["ingersoll-blame-1", "roosevelt-1899-1", "bush-2001-2", "biden-2021-2", "clinton-1993-1", "nixon-1969-1", "roosevelt-1910-2", "carter-1979-2", "reagan-1988-1", "debs-1918-4"];
const START = 5.5; // semitones, about what ordinary conversation covers
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
// How far this voice moves when it speaks freely, from the last few sessions.
const usual = () => { const past = store.get("pitch", []).map((p) => p.own).filter(Boolean).slice(-5); return past.length ? Math.max(FLAT, Math.min(LIVELY, middle(past))) : START; };
const semis = (n) => `${n.toFixed(1)} semitones`;
const clean = (w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

export async function pitch() {
  open("Pitch Control");
  const here = el("p", { className: "dim", textContent: "Loading lines" });
  show([], 0, "Choose a line to work with", "You will say it three ways, then use the same control in your own words.", here);
  const all = await allVoices();
  if (!here.isConnected) return;
  const known = FIRST.map((id) => all.find((x) => x.id === id)).filter(Boolean), more = all.filter((x) => !known.includes(x) && !/[;:]/.test(x.line) && wordsOf(x.line).length >= 6 && wordsOf(x.line).length <= 18);
  const day = Math.floor(new Date().setHours(12) / 864e5) % (known.length || 1), lines = [...known.slice(day), ...known.slice(0, day), ...more];
  const items = lines.map((l, i) => { const b = el("div", { className: "pick", hidden: i > 3 }, el("p", { className: "line", textContent: l.line }), row(btn(i ? "Select" : "Use today's line", () => read(l), i > 0), el("span", { className: "dim", textContent: l.who }))); return b; });
  const others = btn("Show more lines", () => { items.forEach((x) => { x.hidden = false; }); others.hidden = true; }, true);
  const own = field({ id: "ownLine" });
  here.replaceWith(el("div", {}, ...items, others, el("h2", { textContent: "Use your own line" }), el("label", { htmlFor: "ownLine", textContent: "Something you have said, in 6 to 18 words" }), own,
    row(btn("Use this line", () => { const n = wordsOf(own.value).length; if (n < 3) { own.focus(); return; } read({ line: own.value.trim(), who: "You" }); }, true))));
}

function read(l) {
  const words = wordsIn(l.line), got = [], prompt = `“${l.line}” ${l.who}`;
  const live = signal(usual()), text = marked(words, new Set());
  step(0, "Read the line and keep the signal green", "Say it twice in one recording. Let your voice rise and fall inside your comfortable range. Lower isn't better, and louder doesn't count.", text, live.box,
    recorder("Record with the signal", (_, blob) => { keep("Pitch Control: with the signal", blob, prompt); choose(1); }, { hear: live.hear, track: false, read: text }));

  // The same line, with the weight on one word and then on another.
  function choose(n) {
    const before = got[0]?.at;
    const list = el("div", { className: "words" }, ...words.flatMap((w, i) => [btnWord(w, i), " "]));
    function btnWord(w, i) { const b = el("button", { textContent: w, disabled: i === before }); b.onclick = () => say(n, i); return b; }
    step(n, n === 1 ? "Select the one word to lean on" : "Now select a different word", n === 1 ? "Choose the word that changes what the listener takes away." : `Last time you leaned on “${clean(words[before])}”. Moving the weight should change the meaning.`, list);
  }
  function say(n, at) {
    const text = marked(words, new Set([at]), "strong", "Lean on this word");
    step(n, `Say the line and lean on “${clean(words[at])}”`, "Raise or drop your pitch on that word and stretch it a little. Keep the others light.", text,
      recorder("Record", async (r, blob) => {
        keep(`Pitch Control: weight on “${clean(words[at])}”`, blob, prompt);
        got.push({ at, blob, heard: await heaviest(r, blob) });
        if (n === 1) choose(2); else compare();
      }, { track: false, read: text }), row(btn("Choose another word", () => choose(n), true)));
  }
  // The two words that carried the most weight, as positions in the line.
  async function heaviest(r, blob) {
    try {
      const x = await decode(blob), f = features(x), said = emphasis(x, r.lines, f.pitch, f.mid), to = align(words, said.map((w) => w.word));
      return said.map((w, i) => ({ at: to[i], strength: w.strength })).filter((w) => w.at >= 0 && w.strength !== null).sort((a, b) => b.strength - a.strength).slice(0, 2).map((w) => w.at);
    } catch (e) { console.warn(e); return []; }
  }

  // The speaker's ear goes first, then what the app measured.
  function compare() {
    const sound = (g) => el("div", {}, el("h2", { textContent: `Weight on “${clean(words[g.at])}”` }), el("audio", { controls: true, src: URL.createObjectURL(g.blob) }));
    const answer = row(...["Yes, clearly", "A little", "Not yet"].map((t) => btn(t, () => reveal(t), true)));
    step(3, "Does the meaning change between them?", "Play both before you answer.", ...got.map(sound), answer);
    function reveal(mine) {
      const hits = got.filter((g) => g.heard.includes(g.at)).length, unread = got.filter((g) => !g.heard.length).length;
      got.forEach((g) => annotate(g.blob, { result: !g.heard.length ? "Recorded" : g.heard.includes(g.at) ? `“${clean(words[g.at])}” stood out` : `“${clean(words[g.at])}” didn't stand out` }));
      step(3, unread ? "The app couldn't read every recording" : hits === 2 ? "Both words stood out" : hits ? "One of the two words stood out" : "Neither word stood out yet",
        `You said: ${mine.toLowerCase()}. ${hits === 2 ? "Take the same control into your own words." : "Try a bigger change in pitch on the word than feels natural, or trust your ear if you heard it."}`,
        ...got.map((g) => el("div", {}, sound(g), el("p", { className: "note", textContent: g.heard.length ? `The app heard the most weight on “${clean(words[g.heard[0]])}”${g.heard[1] === undefined ? "" : `, then “${clean(words[g.heard[1]])}”`}. It is right about three times in four.` : "The words couldn't be placed in this one." }))),
        row(btn("Continue to your own words", () => free()), btn("Try both again", () => { got.length = 0; choose(1); }, true)));
    }
  }

  function free(q = pick()) {
    const text = el("p", { className: "ask", textContent: q });
    step(4, "Answer in your own words, with no signal", "Speak for about 30 seconds. Before you start, decide which word matters most.", text, row(btn("Another question", () => free(pick(q)), true)),
      recorder("Record answer", (r, blob) => { keep("Pitch Control: own words", blob, q); judge(r, blob, q); }, { aim: 30, read: text, least: 10 }));
  }

  function judge(r, blob, q) {
    step(5, "How much did your voice move?", "Play it, then choose. The measurement comes after your answer.", el("p", { className: "note", textContent: q }), review(r, blob),
      row(...["Stayed near one note", "Moved like conversation", "Moved widely"].map((t, i) => btn(t, () => result(r, blob, i, t), true))));
  }

  async function result(r, blob, mine, name) {
    const past = store.get("pitch", []), last = past.at(-1), base = usual();
    let f = null;
    try { f = features(await decode(blob)); } catch (e) { console.warn(e); }
    if (!f || f.faint || f.voiced < 6) {
      step(5, "Too little voice to measure", "The recording was short, quiet or noisy. Your own judgment stands for today.", review(r, blob), done());
      return;
    }
    const n = f.spread, level = n < FLAT ? 0 : n < LIVELY ? 1 : 2;
    store.set("pitch", [...past, { date: today(), own: Math.round(n * 10) / 10 }].slice(-200));
    annotate(blob, { result: `Pitch moved across ${semis(n)}` });
    step(5, `Your pitch moved across ${semis(n)}`, `${["That is close to one note.", "That is about what ordinary conversation covers.", "That is as wide as most TED speakers."][level]} You said: ${name.toLowerCase()}${mine === level ? ", which matches." : ". Play it once more and listen for the gap."}`,
      table(["Your own words", ["Pitch range", "num"]], [["Today, without the signal", [semis(n), "num"]], ...(last ? [[`Last time, ${dayName(last.date)}`, [semis(last.own), "num"]]] : []), [last ? "Your usual before today" : "Ordinary conversation", [semis(base), "num"]]]),
      el("p", { className: "note", textContent: "One recording varies a lot with the topic. Judge the trend over several sessions." }), review(r, blob), done());
  }
  const done = () => finishDrill("pitch", btn("Another line", pitch, true));
}
