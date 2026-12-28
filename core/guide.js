// The instructions: how the app works, and a briefing for each drill.
import { $, el, store, stats, split, btn, row, directions } from "./ui.js";
import { art } from "./art.js";

const APP = [
  ["Follow the session", "Each day has three exercises: a warm-up, one longer answer and one skill. The next one is highlighted, and the rest are optional."],
  ["Record", "Everything you need stays on screen, with the timer and Stop at the bottom. If you lose your place, pause and continue."],
  ["Assess yourself first", "Review your recording and give your own rating before you see any results."],
  ["Apply the result", "The report names one priority and one assignment for a real conversation."],
];
const TERMS = [
  ["Time to first word", "How long you took to begin speaking after recording started. A silent moment to choose your point is good practice, so this is for reference."],
  ["Pauses mid-sentence", "Silences of half a second or more before a sentence was complete. Aim for fewer."],
  ["Pauses between sentences", "Silences after a complete sentence. These give listeners time to follow, so keep them."],
  ["Filler words per minute", "How often you said um, uh or like. Every \"like\" is counted, including correct uses."],
  ["Sentence length range", "Your shortest and longest sentences. A wider range gives your speech more variety."],
  ["Practice days", "A day counts when you finish one exercise. Two missed days in any seven are treated as rest and don't break a streak."],
  ["Scores", "Rated from 1 to 10. A 5 is average, a 6 is above average and a 7 is exceptional. The app gives at most 8.4, because it reads your words and can't judge presence or an audience's reaction. An answer needs at least 15 words, and an area scores above 5 only when Claude can quote you to show why."],
];
export const GUIDE = {
  clarity: { trains: "Control clarity, stress, phrasing and pace, so your delivery carries as much as your words.", time: "3 to 5 minutes",
    steps: ["Open the suggested mode, or choose another. One is enough for a session.", "Passage reading: read, select the words that sounded unclear, over-pronounce them, then read normally.", "Sound contrasts: read pairs of similar words, judge whether they sound different, then use them in sentences.", "Sentence stress: read only the key words, then the remaining words, then the full passage.", "Phrasing: plan your pauses, read with them, then hold each one twice as long.", "Pace control: read slowly, quickly, then at 165 words per minute."],
    good: ["The emphasized reading feels more pronounced than normal speech.", "The final reading sounds natural and keeps the endings of words.", "Your pauses fall between ideas."],
    note: "Speech recognition can miss a word you pronounced correctly. Weigh its result against your own judgment." },
  words: { trains: "Make precise words available to you mid-sentence, without preparation.", time: "About 8 minutes for five words",
    steps: ["Read the word, its definition and a published example.", "Define it aloud with the definition hidden.", "Compare your answer and mark it correct or for review.", "Use the word in a sentence about something from your own life.", "Decide whether the sentence sounded natural."],
    good: ["Your definition would make sense to someone who has never seen the word.", "Your sentence would fit in an ordinary conversation."],
    note: "Correct words return after longer intervals. Missed words return the next day. You can add words of your own at the bottom of the exercise." },
  stretch: { trains: "Control how much you say, from a single phrase to a developed idea.", time: "About 4 minutes",
    steps: ["State one opinion in about five words. A subject is suggested if you need one.", "Restate it and include your reason.", "Restate it again and add why it matters.", "Reduce it to about five words, without reusing the first version."],
    good: ["Each longer version adds new information.", "The final version is more precise than the first."],
    note: "This exercise tracks word count only and is not scored." },
  organize: { trains: "Organize your thoughts under time pressure, and keep that structure when challenged.", time: "About 6 minutes",
    steps: ["Read the question. No preparation is needed.", "Answer in four parts: point, reason, example, point.", "Read the counterargument and respond to it aloud.", "Review both recordings and rate yourself in four areas.", "Compare your ratings with Claude's, which quote your words as evidence."],
    good: ["Your first sentence states your position.", "Your example describes one specific event.", "Your response addresses the counterargument before returning to your position."],
    note: "One to two minutes is enough for the first answer." },
  real: { trains: "Rehearse the conversations you find difficult, then have them outside the app.", time: "About 6 minutes",
    steps: ["Choose a situation and note a few facts from your own life.", "Read what the other person says, then record your reply. There are two to four turns.", "Rate yourself, then compare with Claude's score.", "Take one assignment into a real conversation.", "Report how it went the next day you practice."],
    good: ["You answer what the other person said before you return to your point.", "Your replies get shorter as the pressure rises.", "You use it in real life within a day or two."],
    note: "Where Claude is available, the other person responds to what you said. Otherwise the replies are written in advance." },
  talk: { trains: "Sustain one idea for longer without losing direction.", time: "30 seconds to 10 minutes, depending on your level",
    steps: ["Accept the suggested topic, enter your own, or choose a story.", "For a topic, speak for the target length using the structure shown for your level.", "For a story, decide what changed, begin with its opposite, and open in a specific place.", "Rate yourself, then compare with Claude's score."],
    good: ["You can state your main point in one sentence before you begin.", "Every part supports that point.", "You end with a deliberate closing sentence.", "A story moves by cause and reversal, and stops at the change."],
    note: "You advance after three talks at a level, once your latest score is at or above your average there." },
  again: { trains: "Find the main point in unplanned speech, then deliver it concisely.", time: "About 6 minutes",
    steps: ["Speak freely for about two minutes, on the suggested subject or your own.", "Review the transcript and write your main point in one sentence.", "Restate the idea in half the time.", "Rate the restatement, then compare with Claude's score."],
    good: ["The restatement opens with your main point.", "You removed side details and kept the strongest example."],
    note: "Only the restatement is scored. The first version is meant to be unplanned." },
  strong: { trains: "Use proven sentence structures to make your main point memorable.", time: "About 5 minutes",
    steps: ["Open the suggested structure and read the original line aloud.", "Write your own sentence with that structure, on a topic you care about.", "Say it from memory, as if the subject had just come up.", "Decide whether it sounded natural or forced."],
    good: ["The sentence says something you believe.", "Every word is one you would use in conversation.", "You use one strong sentence in an answer, not five."],
    note: "These structures draw attention. Save them for your main point." },
};

const numbered = (items) => el("ol", { className: "how" }, ...items.map((t) => el("li", { textContent: t })));
const plain = (items) => el("ul", { className: "good" }, ...items.map((t) => el("li", { textContent: t })));
const body = (g) => split(
  [el("h2", { textContent: "Instructions" }), numbered(g.steps)],
  [el("h2", { textContent: "What good looks like" }), plain(g.good), el("h2", { textContent: "Note" }), el("p", { className: "dim", textContent: g.note })]);

// Shown the first time a drill is opened, before anything records.
export const isNew = (id) => !store.get("seen", []).includes(id);
export function brief(id, name, start) {
  const g = GUIDE[id];
  $("drillTitle").textContent = name;
  $("drillBody").replaceChildren(directions([], 0, "Read this once, then choose Start", `${g.time}. You won't see this page again unless you open How this works.`), el("div", { className: "open" }, art(id), el("p", { className: "aim", textContent: g.trains })),
    row(btn("Start", () => { store.set("seen", [...store.get("seen", []), id]); start(); })), body(g));
}
// The same briefing on top of the drill, so nothing in progress is lost.
export function openGuide(id, name) {
  const box = $("help"), close = btn("Close", () => box.close(), true);
  box.replaceChildren(el("div", { className: "row" }, el("h1", { textContent: name }), close), el("p", { textContent: GUIDE[id].trains }), body(GUIDE[id]));
  box.showModal();
}

const cards = () => el("ol", { className: "four" }, ...APP.map(([t, d]) => el("li", {}, el("b", { textContent: t }), el("span", { textContent: d }))));
export function homeGuide() {
  const box = $("intro");
  box.hidden = !isNew("app");
  if (!box.hidden) box.replaceChildren(el("div", { className: "row" }, el("h2", { textContent: "How it works" }),
    btn("Dismiss", () => { store.set("seen", [...store.get("seen", []), "app"]); box.hidden = true; }, true)), cards(),
    el("p", { className: "note", textContent: "Instructions appear before each exercise the first time you open it. To read them again, choose How it works in the menu." }));
}
export function guidePage(drills) {
  $("guideBody").replaceChildren(
    el("section", {}, el("h2", { textContent: "Your session" }), cards()),
    el("section", {}, el("h2", { textContent: "Exercises" }), ...drills.map((d) => el("details", {},
      el("summary", {}, el("b", { textContent: d.name }), el("span", { textContent: GUIDE[d.id].trains })), body(GUIDE[d.id]), el("a", { href: `#${d.id}`, textContent: `Open ${d.name}` })))),
    el("section", {}, el("h2", { textContent: "Understanding your results" }), stats(TERMS)),
    el("section", {}, el("h2", { textContent: "Sources" }), el("p", { className: "dim", textContent: "Several exercises are adapted, in our own words, from Grant Fairbanks, Voice and Articulation Drillbook (Articulation); Mark Forsyth, The Elements of Eloquence (Strong Sentences); and Matthew Dicks, Storyworthy (stories). Passages are credited where they appear." })),
    el("section", {}, el("h2", { textContent: "Privacy" }), el("p", { className: "dim", textContent: "Recordings are kept in this tab and removed when it closes, except the five benchmark answers, which are saved in this browser until you delete them. Speech is transcribed on your device. Claude receives the transcript only, to write counterarguments and scores. Your scores, vocabulary, notes and today's transcripts are saved in this browser." })));
}
