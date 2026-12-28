// Strong Sentences: study how a line works, build one on your own topic, then say it from memory.
import { el, store, today, dayName, wordsOf, textOf, keep, recorder, open, step as show, row, btn, field, table, split, finishDrill } from "../core/ui.js";
import { missed, marked, heardWords } from "../core/match.js";
import { log } from "../core/score.js";
import { pick } from "./organize.js";
import { TECHNIQUES, voices } from "./passages.js";
import { diagram, DIAGRAM_IDS } from "../art/diagrams.js";

const STEPS = ["Study", "Write", "Deliver", "Review"];
const step = (...a) => show(STEPS, ...a);
const numbered = (items) => el("ol", { className: "how" }, ...items.map((t) => el("li", {}, el("span", { textContent: t }))));

export const nextTechnique = () => { const mine = store.get("strong", []); return TECHNIQUES.map((t) => [mine.filter((m) => m.id === t.id).length, t]).sort((a, b) => a[0] - b[0])[0][1]; };

export function strong() {
  open("Strong Sentences");
  const mine = store.get("strong", []);
  const next = nextTechnique();
  const rows = table(["Structure", ["Last practiced", "opt"], ["", "num"]], TECHNIQUES.map((t) => {
    const last = mine.findLast((m) => m.id === t.id);
    return [el("div", { className: "withArt" }, ...drawing(t), el("b", { textContent: t.name }), el("small", { textContent: t.use })), [last ? dayName(last.date) : "Not yet", "opt dim"], [btn("Open", () => study(t), t !== next), "num"]];
  }), "list modes");
  [...rows.tBodies[0].rows].forEach((r, i) => r.classList.toggle("now", TECHNIQUES[i] === next));
  show([], 0, "Choose a structure", "The next one is highlighted. One is enough for a session.", rows, ...(mine.length ? [el("h2", { className: "later", textContent: "Your sentences" }),
    ...mine.slice(-5).reverse().map((m) => el("blockquote", {}, m.text, el("small", { textContent: `${TECHNIQUES.find((t) => t.id === m.id)?.name}, ${dayName(m.date)}` })))] : []));
}

const model = (t) => el("div", {}, el("p", { className: "ask", textContent: t.line }), el("p", { className: "dim", textContent: t.who }));
const drawing = (t) => (DIAGRAM_IDS.includes(t.id) ? [diagram(t.id)] : []);
const how = (t) => [...drawing(t), el("h2", { textContent: `How to build it` }), numbered(t.build), el("p", { className: "note", textContent: `Formal name: ${t.term}.` })];

// Every line for this structure, starting with one not used last time.
async function study(base, at = store.get("strong", []).filter((m) => m.id === base.id).length) {
  const all = await voices(base.id);
  if (location.hash !== "#strong") return;
  if (!all.some((x) => x.line === base.line)) all.push(base);
  const t = { ...base, why: "", ...all[at % all.length], id: base.id };
  const line = model(t);
  step(0, "Read this line aloud", "Listen for where the weight falls.", split([line, t.why ? el("p", { textContent: t.why }) : "",
    recorder("Record original", (_, blob) => { keep(`Strong Sentences: ${t.name}, original`, blob); write(t); }, { track: false, read: line }), ...(all.length > 1 ? [row(btn(`Another speaker, ${all.length - 1} more`, () => study(base, at + 1), true))] : [])], [el("h2", { textContent: t.name }), el("p", { textContent: t.use }), ...how(t)]));
}

function write(t, topic = pick(), draft = "") {
  const about = field({ id: "about", value: topic }), text = field({ id: "sentence", value: draft });
  step(1, "Write your own sentence", "Use the structure to say something you believe, in words you would use in conversation.", split([
    el("label", { htmlFor: "about", textContent: "Topic" }), about,
    row(btn("Suggest another", () => { about.value = pick(about.value); }, true)),
    el("label", { htmlFor: "sentence", textContent: "Your sentence" }), text,
    row(btn("Continue", () => { if (!text.value.trim()) { text.focus(); return; } deliver(t, about.value.trim(), text.value.trim()); }))],
    [...how(t), el("h2", { textContent: "Original" }), el("p", { className: "line", textContent: t.line })]));
}

function deliver(t, topic, text) {
  const line = el("p", { className: "ask", textContent: text, hidden: true });
  const peek = btn("Show sentence", () => { line.hidden = !line.hidden; peek.textContent = line.hidden ? "Show sentence" : "Hide sentence"; }, true);
  step(2, "Say your sentence from memory", "Speak as if someone had just raised the subject. Your sentence is hidden until you choose Show sentence.", el("p", { className: "ask", textContent: topic || t.name }), el("p", { className: "tip", textContent: t.say }), line,
    recorder("Record sentence", (r, blob) => {
      keep(`Strong Sentences: ${t.name}`, blob, topic);
      const said = textOf(r), words = wordsOf(text), off = missed(words, heardWords(r));
      log(`Strong Sentences, ${t.name}`, topic, said);
      const finish = (natural) => {
        store.set("strong", [...store.get("strong", []), { id: t.id, text, natural, date: today() }].slice(-100));
        step(3, natural ? "Sentence saved" : "Sentence saved for another attempt", natural ? "Use it once in a real conversation this week, if the subject comes up." : "A structure that sounds forced usually has too many words or too formal a word.",
          el("blockquote", { textContent: text }), finishDrill("strong", btn(natural ? "New sentence" : "Revise it", () => (natural ? strong() : write(t, topic, text)), true)));
      };
      step(3, "Did it sound like you?", off.size ? "Words you changed or dropped are underlined. A change that felt natural may be an improvement." : "You delivered every word as written.",
        marked(words, off), el("audio", { controls: true, src: URL.createObjectURL(blob) }), el("p", { textContent: t.check }),
        row(btn("Natural", () => finish(true)), btn("Forced", () => finish(false), true), btn("Record again", () => deliver(t, topic, text), true)));
    }), row(peek));
}
