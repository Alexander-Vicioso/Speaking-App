// The instructions: how the app works, and a briefing for each drill.
import { $, el, store, stats, split, btn, row, directions } from "./ui.js";
import { art } from "./art.js";

const APP = [
  ["Follow the session", "Each day has four exercises: two for your voice, one longer answer and one skill. The next one is highlighted, and the rest are optional."],
  ["Record", "Everything you need stays on screen, with the timer and Stop at the bottom. If you lose your place, pause and continue."],
  ["Assess yourself first", "Review your recording and give your own rating before you see any results."],
  ["Apply the result", "The report quotes what went wrong, worst first, and gives you one thing to fix. Progress shows whether it keeps coming back."],
];
const TERMS = [
  ["Time to first word", "How long you took to begin speaking after recording started. A silent moment to choose your point is good practice, so this is for reference."],
  ["Pauses mid-sentence", "Silences of half a second or more before a sentence was complete. Aim for fewer."],
  ["Pauses between sentences", "Silences after a complete sentence. These give listeners time to follow, so keep them."],
  ["Filler words per minute", "How often you said um, uh, you know, or a like that added nothing. \"I like it\", \"feels like home\" and \"she was like, no\" aren't counted. The app decides by rule and can be wrong, so treat it as close, not exact. Counts from before December 28, 2026 worked differently and are left out of comparisons."],
  ["Catch your fillers", "Offered after every scored answer. You hear up to a minute of it, tap each filler, then see which ones you missed and answer again with silence in their place. Filler words stay unmarked in a scored answer until you have listened, or choose to show them."],
  ["Finish your sentences", "Offered after Extended Speaking and presentations. Claude finds up to four sentences you started and never completed, and you say each one whole. It can be wrong, so you can say that you did finish one. The app never suggests an ending."],
  ["Sentence length range", "Your shortest and longest sentences. A wider range gives your speech more variety."],
  ["Practice days", "A day counts when you finish one exercise. Two missed days in any seven are treated as rest and don't break a streak."],
  ["Scores", "Rated from 1 to 10. A 5 is average, a 6 is above average and a 7 is exceptional. The app gives at most 8.4, because it can't judge presence or an audience's reaction. An answer needs at least 15 words, and an area scores above 5 only when Claude can quote you to show why."],
  ["Mistakes", "Claude names up to three for each scored answer, and each one has to be quoted from your transcript unless something was missing. Filler words, pauses, flat pitch, faded endings and unstressed words are measured from the recording. Mistakes never change a score. A mistake that didn't appear in an answer isn't proof that it's gone, so Progress counts it over your last 12 answers."],
  ["Delivery", "Measured from your recording and counted as one more area of every score: how far your pitch moves, whether pauses fall between ideas, whether sentence endings hold, and whether you lean on the words that carry your point. It needs 20 seconds of talking, and is left out when the recording is too short or unclear. The scale was set so that ordinary work meetings land around 5 and TED talks around 6, and it stops at 7.5. Charm isn't scored, because nothing can measure it honestly."],
  ["Words only", "A score made without delivery, either before December 28, 2026 or from a short recording. Weekly comparisons use the words alone unless every score includes delivery."],
];
export const GUIDE = {
  clarity: { trains: "Control clarity, stress, phrasing and pace, so your delivery carries as much as your words.", time: "3 to 5 minutes",
    steps: ["Open the suggested mode, or choose another. One is enough for a session.", "Passage reading: read, select the words that sounded unclear, over-pronounce them, then read normally.", "Sound contrasts: read pairs of similar words, judge whether they sound different, then use them in sentences.", "Sentence stress: read only the key words, then the remaining words, then the full passage.", "Phrasing: plan your pauses, read with them, then hold each one twice as long.", "Pace control: read slowly, quickly, then at 165 words per minute."],
    good: ["The emphasized reading feels more pronounced than normal speech.", "The final reading sounds natural and keeps the endings of words.", "Your pauses fall between ideas."],
    note: "Speech recognition can miss a word you pronounced correctly. Weigh its result against your own judgment." },
  pitch: { trains: "Move your pitch on purpose, so a listener hears which words matter.", time: "About 4 minutes",
    steps: ["Read a real speaker's line while a live signal shows whether your pitch is moving.", "Say it again with the weight on one word, then on a different one.", "Listen to both and decide whether the meaning changed.", "Answer a question in your own words with no signal.", "Judge your own pitch, then see the measurement."],
    good: ["Your voice moves on the word that matters and stays light on the rest.", "It feels bigger to you than it sounds on the recording.", "You stay in a comfortable range and never push for a lower voice."],
    note: "Based on a study in which speakers who saw a live signal of their pitch movement gained more than those who only heard recordings, and kept the gain in a new talk. It was small, 14 people, all learning English, so your own trend matters more than the study." },
  breath: { trains: "Breathe where ideas end, and speak for longer without running short or tiring.", time: "About 4 minutes",
    steps: ["Planned breaths: mark where each idea ends in a passage, then breathe at every mark.", "One idea, one breath: answer a question, and stop to breathe after each complete idea.", "Say honestly how it felt. The length grows only after two easy rounds.", "Voice warm-up: five gentle sounds before a session, with nothing recorded."],
    good: ["You breathe before you need to.", "Your last word is as strong as the first.", "You stop while your voice still feels easy."],
    note: "In a study of 16 healthy adults, breaths came about every four to five seconds in free speech, and 98% of breaths in reading fell at grammatical breaks. Evidence for warm-ups is thin: teachers reported an easier voice after six weeks, but measurements didn't separate them from the comparison group. In a study of 10 people, quiet rest worked as well as voice exercises, so the app also asks you to take breaks. If speaking hurts, or your voice stays tired or hoarse for more than two or three weeks, see a doctor or a speech-language pathologist." },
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
    steps: ["Choose a situation and note a few facts from your own life.", "Read what the other person says, then record your reply. There are two to four turns.", "Rate yourself, then compare with Claude's score.", "Take one assignment into a real conversation.", "Report how it went the next day you practice.", "For a presentation, choose Run through a presentation: breathe slowly, give the whole talk once, then give it to a real person and log how it went."],
    good: ["You answer what the other person said before you return to your point.", "Your replies get shorter as the pressure rises.", "You use it in real life within a day or two."],
    note: "Where Claude is available, the other person responds to what you said. Otherwise the replies are written in advance." },
  talk: { trains: "Sustain one idea for longer without losing direction.", time: "30 seconds to 10 minutes, depending on your level",
    steps: ["Accept the suggested topic, enter your own, or choose a story.", "For a topic, write your point in one sentence. The app never edits it, and hides it while you talk.", "Open with your point, speak for the target length, and close on your point.", "Say the point again from memory, then compare it with what you wrote and how you opened.", "For a story, decide what changed, begin with its opposite, and open in a specific place.", "Rate yourself, then compare with Claude's score."],
    good: ["Your point is the same sentence before, during and after the talk.", "Every part supports that point.", "You end with a deliberate closing sentence.", "A story moves by cause and reversal, and stops at the change."],
    note: "You advance after three talks at a level, once your latest score is at or above your average there." },
  again: { trains: "Find the main point in unplanned speech, then deliver it concisely.", time: "About 6 minutes",
    steps: ["Speak freely for about two minutes, on the suggested subject or your own.", "Review the transcript and write your main point in one sentence.", "Restate the idea in half the time.", "Say it once more in half of that.", "Rate the second version, then compare with Claude's score."],
    good: ["The restatement opens with your main point.", "You removed side details and kept the strongest example."],
    note: "Only the second version is scored. The first is meant to be unplanned, and the third is too short to hold a reason and an example." },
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
    el("section", {}, el("h2", { textContent: "Sources" }), el("p", { className: "dim", textContent: "Several exercises are adapted, in our own words, from Grant Fairbanks, Voice and Articulation Drillbook (Articulation); Mark Forsyth, The Elements of Eloquence (Strong Sentences); and Matthew Dicks, Storyworthy (stories). Pitch Control follows Hincks and Edlund, Language Learning & Technology, 2009. Breath and Stamina draws on Wang and others, 2010 (breath groups), Pereira and others, 2015 (warm-up for teachers), and Fujiki and others, 2021 (rest). Catch your fillers follows two University of South Florida studies in which all 10 students used fewer fillers after learning to notice them. They were small, and some students needed refreshers. Emphasis detection was tested on the StressPresso recordings. Passages are credited where they appear." })),
    el("section", {}, el("h2", { textContent: "Privacy" }), el("p", { className: "dim", textContent: "Recordings are kept in this tab and removed when it closes, with two exceptions saved in this browser: scored answers, for 30 days (the best of each week for longer), and the five benchmark answers. You can delete both on the Progress page. Speech is transcribed, and your voice measured, on your device. Claude receives the transcript only, to write counterarguments and scores. Your scores, the transcripts and mistakes behind them, vocabulary and notes are saved in this browser." })));
}
