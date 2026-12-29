// Storytelling, inside Extended Speaking. Adapted from techniques in Matthew Dicks, Storyworthy.
import { el, store, dayName, keep, recorder, review, open, step as show, row, btn, field, table, textOf, finishDrill } from "../core/ui.js";
import { judge, log, STORY } from "../core/score.js";
import { finishSentences } from "../core/finish.js";
import { noticeOwned } from "./words.js";
import { STORY_PROMPTS } from "./passages.js";
import { talk } from "./talk.js";
import { diagram } from "../art/diagrams.js";

const STEPS = ["Find", "Plan", "Tell", "Review"];
const any = (not) => { const list = STORY_PROMPTS.filter((p) => p !== not); return list[Math.floor(Math.random() * list.length)]; };

export function story() {
  open("Extended Speaking: Story");
  const prompt = el("p", { className: "ask", textContent: any() }), own = field({ id: "own" });
  const moments = store.get("moments", []).slice(-6).reverse();
  show(STEPS, 0, "Find a story", "Use the prompt to recall something that happened to you. Small, ordinary events work well.", prompt,
    row(btn("Use this", () => plan(prompt.textContent)), btn("Another prompt", () => { prompt.textContent = any(prompt.textContent); }, true)),
    el("label", { htmlFor: "own", textContent: "Or name your own" }), own,
    row(btn("Continue", () => { if (!own.value.trim()) { own.focus(); return; } plan(own.value.trim()); }, true)),
    ...(moments.length ? [el("h2", { className: "later", textContent: "Moments you saved" }), table(["Moment", ["", "num"]], moments.map((m) => [
      el("div", {}, m.text, el("small", { textContent: dayName(m.date) })), [btn("Use", () => plan(m.text), true), "num"]]))] : []));
}

function plan(subject) {
  const fields = [
    ["change", "What changed?", "The moment you realized, decided or felt something new. This is where the story ends."],
    ["before", "What was true before it?", "The opposite of the ending. This is where the story begins."],
    ["place", "Where does it open?", "A specific place, and what you were doing there."],
  ].map(([id, name, hint]) => ({ name, input: field({ id: `story-${id}` }), id, hint }));
  show(STEPS, 1, "Plan the story from its end", "Answer the three questions. A few words for each is enough.", el("p", { className: "ask", textContent: subject }),
    diagram("story"), ...fields.flatMap((f) => [el("label", { htmlFor: f.input.id, textContent: f.name }), el("p", { className: "note", textContent: f.hint }), f.input]),
    row(btn("Continue", () => {
      const empty = fields.find((f) => !f.input.value.trim());
      if (empty) { empty.input.focus(); return; }
      tell(subject, Object.fromEntries(fields.map((f) => [f.id, f.input.value.trim()])));
    })));
}

const count = (text, words) => text.match(new RegExp(`\\b(${words})\\b`, "gi"))?.length ?? 0;
function tell(subject, p) {
  const card = el("dl", { className: "card" }, ...[["Open here", p.place], ["Before", p.before], ["End here", p.change]].flatMap(([a, b]) => [el("dt", { textContent: a }), el("dd", { textContent: b })]));
  show(STEPS, 2, "Tell the story in about two minutes", "Start inside the scene, without an introduction. Connect events with but, so and because. Stop when you reach the change.", el("p", { className: "ask", textContent: subject }), card,
    recorder("Record story", (r, blob) => {
      keep("Extended Speaking: story", blob, subject);
      const text = textOf(r), owned = noticeOwned(text);
      log("Extended Speaking, story", subject, text);
      judge({ steps: STEPS, at: 3, drill: "talk", question: `A true story: ${subject}. The change it should reach: ${p.change}. Before it: ${p.before}.`, text, clips: [[r, blob, subject]], parts: STORY, detail: () => [review(r, blob)], more: () => [btn("Finish your sentences", () => finishSentences({ steps: STEPS, at: 3, r, blob, drill: "talk" }), true)], then: () => el("div", {},
        el("div", { className: "facts" },
          el("div", {}, el("b", { textContent: count(text, "but|so|because|until|instead|except") }), "links that show cause or change"),
          el("div", {}, el("b", { textContent: count(text, "and then|then") }), "uses of then")),
        owned.length ? el("p", { textContent: `Mastered, because you used it unprompted: ${owned.join(", ")}.` }) : "",
        finishDrill("talk", btn("New story", story, true), btn("Speak on a topic", talk, true))) });
    }, { aim: 120, read: card, least: 20 }));
}
