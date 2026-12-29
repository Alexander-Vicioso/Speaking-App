// The daily report. The bold text alone should tell the whole day; everything lighter is optional detail.
import { $, el, store, day, today, mmss, btn, row, takes, idOf, recording, field, counted } from "./ui.js";
import { decode } from "./audio.js";
import { describeTone } from "./delivery.js";
import { lowest, strongest } from "./score.js";
import { standing, week, best } from "./progress.js";
import { finish as ring, countTo } from "../art/motion.js";

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const some = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// What each kind of recording was, from its name. "aloud" means the words were read, so filler words and pauses say nothing about it.
const DID = [
  [/^Articulation: first/, "You read a passage cold, before any correction.", "aloud"],
  [/^Articulation: with/, "You over-pronounced the words that were unclear.", "aloud"],
  [/^Articulation: final/, "You read the same passage again at normal speed.", "aloud"],
  [/^Sound contrasts/, "You separated two sounds that are easy to blur.", "aloud"],
  [/^Sentence stress/, "You moved the stress to change what the sentence means.", "aloud"],
  [/^Phrasing/, "You grouped words into phrases and paused between them.", "aloud"],
  [/^Pace control/, "You read a passage at a pace you chose.", "aloud"],
  [/^Pitch Control: own/, "You answered freely, with no signal to follow."],
  [/^Pitch Control/, "You moved your pitch, and the weight, on purpose.", "aloud"],
  [/^Breath and Stamina: planned/, "You breathed where you had planned to.", "aloud"],
  [/^Breath and Stamina/, "The task: one complete idea for each breath."],
  [/^Strong Sentences: .*, original$/, "You read the speaker's sentence to feel its structure.", "aloud"],
  [/^Strong Sentences/, "The task: your own sentence on the speaker's structure."],
  [/^Structured Response: answer/, "The task: a point, a reason and an example."],
  [/^Structured Response: counter/, "The task: answer the objection, then return to your point."],
  [/^Real Situations: check-in/, "You reported how the real conversation went."],
  [/^Real Situations/, "You replied in a rehearsed conversation."],
  [/^Extended Speaking: point/, "You said your point again from memory, after the talk."],
  [/^Extended Speaking: story/, "The task: a true story that ends somewhere different from where it began."],
  [/^Extended Speaking/, "The task: hold one topic without drifting."],
  [/^Refine and Restate: first/, "You talked a thought through at full length."],
  [/^Refine and Restate/, "The task: the same point in half the time."],
  [/^Expand and Condense/, "You fitted one opinion to a set length."],
  [/^Vocabulary: defining/, "You defined the word without seeing the definition."],
  [/^Vocabulary: using/, "You used the word in a sentence from your own life."],
  [/^Catching fillers/, "You answered again with a silent pause in place of each filler."],
  [/^Second version/, "You redid the weakest moment of an answer."],
  [/^Unfinished/, "You left before this exercise was done."],
];

// How one recording came out: a bold verdict, then the facts behind it.
function outcome(t, aloud) {
  if (!t.words) return ["No transcript", "The recording is here, but its words weren't recognized."];
  const facts = [`${some(t.words, "word")} in ${mmss(t.length)}`];
  if (aloud) return [t.result ?? "Recorded", `${facts}, about ${Math.round(t.pace)} words a minute.`];
  facts.push(t.fillers ? some(t.fillers, "filler word") : "no filler words", t.mid ? `${some(t.mid, "pause")} mid-sentence` : "no pauses mid-sentence");
  const rate = t.fillers / Math.max(t.length / 60, 1 / 6);
  const verdict = t.result ? t.result : t.score ? `Scored ${t.score.toFixed(1)}. ${t.weak} was weakest.`
    : t.fillers >= 3 && rate >= 5 ? `${some(t.fillers, "filler word")}, enough to notice`
    : t.mid >= 3 ? `You stopped mid-sentence ${t.mid} times`
    : t.length >= 8 && !t.fillers && !t.mid ? "No filler words and no mid-sentence pauses"
    : t.length >= 8 ? "Mostly fluent" : "Short answer";
  return [verdict, `${facts.join(", ")}.`];
}

function card(t) {
  const [, did, aloud] = DID.find(([name]) => name.test(t.name)) ?? [0, ""], [verdict, facts] = outcome(t, aloud), kept = takes.find((k) => idOf(k) === idOf(t));
  const tone = el("p", { className: "tone", hidden: true });
  const show = (d) => { tone.replaceChildren(el("b", { textContent: `Tone: ${d.label.toLowerCase()}. ` }), d.text); tone.hidden = false; };
  const none = () => { if (!aloud) { tone.textContent = "Tone: not enough steady voice to tell. It works best on answers of 15 seconds or more."; tone.className = "tone dim"; tone.hidden = false; } };
  if (t.tone) show(t.tone); else if (t.tone === null) none();
  const box = el("article", { className: "take" },
    el("div", {}, el("h3", { textContent: t.name }), el("p", { className: "dim", textContent: did }), t.prompt ? el("p", { className: "line", textContent: t.prompt }) : ""),
    el("div", {}, el("p", { className: "came", textContent: verdict }), t.why ? el("p", { textContent: t.why }) : "", tone, el("p", { className: "dim", textContent: facts }),
      !aloud && t.text ? el("q", { textContent: t.text.length >= 160 ? `${t.text.replace(/\s+\S*$/, "")}…` : t.text }) : "",
      kept ? el("audio", { controls: true, src: URL.createObjectURL(kept.blob) }) : el("small", { textContent: "The audio was cleared when the page was reloaded." })));
  return { box, show, none, t, kept };
}

// Tone takes a moment to measure, so it is filled in one recording at a time and saved for the day.
async function addTones(cards) {
  for (const { box, show, none, t, kept } of cards) {
    if (t.tone !== undefined || !kept?.r) continue;
    await new Promise((r) => setTimeout(r, 40));
    if (!box.isConnected || recording.at !== null) return;
    let tone = null;
    try { tone = describeTone(await decode(kept.blob), kept.r); } catch (e) { console.warn(e); }
    const d = day();
    store.set("day", { ...d, takes: (d.takes ?? []).map((x) => (idOf(x) === idOf(t) ? { ...x, tone } : x)) });
    if (tone) show(tone); else none();
  }
}

export function report({ plan, nameOf, question }) {
  const d = day(), n = d.done.length, scores = (d.scores ?? []).filter((s) => s.claude), kept = d.takes ?? [];
  const free = kept.filter((t) => t.words && !DID.find(([name]) => name.test(t.name))?.[2]), minutes = free.reduce((a, t) => a + t.length, 0) / 60;
  const session = plan(), did = session.filter((x) => d.done.includes(x.id)).length;
  $("doneTitle").textContent = "Daily report";
  $("doneLine").textContent = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  // The headline and the four numbers.
  const low = lowest(scores), high = strongest(scores);
  const fillers = free.reduce((a, t) => a + t.fillers, 0) / Math.max(minutes, 1 / 60);
  const past = counted(store.get("measures", [])).filter((m) => m.date < today() && free.length && m.words >= 5).slice(-30);
  const usual = past.length >= 3 ? mean(past.map((m) => m.fillers)) : null;
  const tile = (value, label, note = "", digits = 0) => {
    const b = el("b", { textContent: value });
    if (typeof value === "number") { b.textContent = value.toFixed(digits); countTo(b, value, { digits }); }
    return el("div", {}, b, el("span", { textContent: label }), note ? el("small", { textContent: note }) : "");
  };
  $("dayHead").replaceChildren(
    el("div", {}, el("h2", { textContent: !n ? "Nothing finished yet today" : did === session.length ? "Full session done" : `${some(n, "exercise")} done` }), el("p", { textContent: n ? standing() : "Finish one exercise and your report starts here." }), week()),
    did ? ring({ done: did, total: session.length, minutes: d.started ? Math.round(((d.ended ?? Date.now()) - d.started) / 60000) : 0 }) : "");
  $("dayTiles").replaceChildren(...(free.length ? [
    tile(mmss(minutes * 60), "speaking freely"), tile(free.reduce((a, t) => a + t.words, 0), "words spoken"),
    tile(fillers, "filler words a minute", usual === null ? "" : `usually ${usual.toFixed(1)}`, 1),
    scores.length ? tile(mean(scores.map((s) => s.claude)), "average score", `you gave yourself ${mean(scores.map((s) => s.mine)).toFixed(1)}`, 1) : tile("–", "average score", "no scored exercise today"),
  ] : []));

  // Three things to take away.
  const point = (label, title, text) => el("div", {}, el("small", { textContent: label }), el("b", { textContent: title }), el("p", { textContent: text }));
  $("dayPoints").replaceChildren(...(low ? [
    ...(high && high.score - low.score >= 0.1 ? [point("Strongest", `${high.name}, ${high.score.toFixed(1)}`, "Your best area today.")] : []),
    point("Work on", `${low.name}, ${low.score.toFixed(1)}`, low.problem), point("Do this next", low.assignment, "One real conversation is enough.")]
    : [point("Do this next", "Finish a scored exercise", "Structured Response, Real Situations, Extended Speaking and Refine and Restate give you a strongest area, a weakest one and an assignment.")]));

  // Every recording: what you did, and how it came out.
  const cards = kept.map(card);
  const copy = btn("Copy session", async () => {
    const text = [`SESSION ${d.date}`, `Exercises: ${d.done.map(nameOf).join(", ")}`, ...(d.log ?? []).map((l) => `\n${l.drill}. ${l.prompt}\n${l.text}`)].join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; } catch { copy.after(el("textarea", { value: text, readOnly: true })); }
  }, true);
  $("playback").replaceChildren(...(cards.length ? cards.map((c) => c.box) : [el("p", { className: "dim", textContent: "No recordings yet today." })]), ...(cards.length || d.log?.length ? [row(copy)] : []));
  addTones(cards);

  const moment = field({ id: "momentText" }), saved = el("p", { className: "note" });
  saved.setAttribute("role", "status");
  $("moment").replaceChildren(
    el("div", {}, el("h2", { textContent: "Save a moment" }), el("label", { htmlFor: "momentText", textContent: "What happened today that you would tell someone about?" }), moment, row(btn("Save moment", () => {
      if (!moment.value.trim()) { moment.focus(); return; }
      store.set("moments", [...store.get("moments", []), { date: d.date, text: moment.value.trim() }].slice(-365));
      moment.value = ""; saved.textContent = "Saved. You can use it for a story in Extended Speaking.";
    }, true)), saved),
    el("div", {}, el("h2", { textContent: "Tomorrow's question" }), el("p", { className: "line", textContent: question }), el("p", { className: "dim", textContent: `Longest streak: ${some(best(), "day")}.` })));
}
