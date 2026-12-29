// The daily report: what went wrong, in your own words, and the one thing to fix. The bold text alone should tell it.
import { $, el, store, table, day, today, mmss, dayName, btn, row, takes, idOf, recording, field, counted } from "./ui.js";
import { decode } from "./audio.js";
import { describeTone } from "./delivery.js";
import { lowest, areaName, AREAS } from "./score.js";
import { best } from "./progress.js";
import { finish as ring } from "../art/motion.js";
import { kind, rank, history, lastFix, hear, marked, quoted, loadAnswers, recordings, RULE } from "./mistakes.js";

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
    : t.length >= 8 ? "Not scored" : "Short answer";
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

// One scored answer: its score, the text with the mistakes marked, and each one explained.
export function answerCard(s, nameOf, open) {
  const box = el("details", { className: "answer", open }, el("summary", {}, el("span", {}, el("b", { textContent: s.q || "An earlier answer" }), el("small", { textContent: `${nameOf(s.drill)}, ${dayName(s.date)}` })),
    el("span", { className: "num" }, el("b", { textContent: s.claude.toFixed(1) }), el("small", { textContent: `you said ${s.mine.toFixed(1)}` }))));
  box.append(...answerBody(s));
  return box;
}
export function answerBody(s) {
  if (!(s.rule >= RULE)) return [el("p", { className: "dim", textContent: "Scored before mistakes and transcripts were saved, so only the number is left." })];
  const play = el("div"), marks = s.mistakes.map((m) => el("li", {}, el("b", { textContent: `${kind(m.kind).name}. ` }), m.why, " ", hear(s, m)));
  recordings(s).then((clips) => play.replaceChildren(...clips.map((b) => el("audio", { controls: true, src: URL.createObjectURL(b) }))));
  return [s.text ? marked(s) : el("p", { className: "dim", textContent: "This transcript was cleared to save space." }), marks.length ? el("ol", { className: "marks" }, ...marks) : el("p", { textContent: "No mistake a listener would notice." }), play];
}

// Mistakes from today's recordings that aren't scored: filler words, and words a passage lost.
function unscored(kept) {
  const out = [], put = (id, why, quote = "") => out.push({ kind: id, weight: 1, cases: [{ m: { kind: id, quote, why } }] });
  const free = kept.filter((t) => t.words && !t.score && !DID.find(([name]) => name.test(t.name))?.[2]);
  const n = free.reduce((a, t) => a + t.fillers, 0), time = free.reduce((a, t) => a + t.length, 0);
  if (n >= 3 && n / Math.max(time / 60, 1 / 6) >= 5) put("fillers", `${n} filler words in ${mmss(time)} of free speech, about one every ${Math.max(1, Math.round(time / n))} seconds.`);
  // The last reading of each passage is the one that counts.
  const reads = Object.values(Object.fromEntries(kept.filter((t) => t.missed).map((t) => [t.prompt, t]))).filter((t) => t.missed.length);
  if (reads.length) put("unclear", `In your last reading the app couldn't recognize ${reads.flatMap((t) => t.missed).slice(0, 10).map((w) => `“${w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")}”`).join(", ")}. It can mishear, so trust your ear.`);
  return out;
}

const link = (go, quiet) => el("a", { className: quiet ? "go quiet" : "go", href: `#${go[0]}`, textContent: `Train it: ${go[1]}` });

export function report({ plan, nameOf, question }) {
  loadAnswers();
  const d = day(), n = d.done.length, kept = d.takes ?? [], all = store.get("scores", []);
  const scores = all.filter((s) => s.date === d.date), full = scores.filter((s) => s.rule >= RULE), older = scores.filter((s) => !(s.rule >= RULE));
  const session = plan(), did = session.filter((x) => d.done.includes(x.id)).length;
  $("doneTitle").textContent = "Daily report";
  $("doneLine").textContent = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  // Scored answers first. Filler words are already counted in those.
  const scored = rank(full), list = [...scored, ...unscored(kept).filter((x) => !scored.some((y) => y.kind === x.kind))], low = lowest(scores), top = list[0]?.kind === "unclear" && low ? undefined : list[0]; // a possibly misheard word never outranks a scored answer
  const lead = (label, title, ...rest) => el("div", {}, el("small", { textContent: label }), el("h2", { textContent: title }), ...rest);
  const body = (x) => { const { m, s } = x.cases[0]; return [...quoted(m.quote), el("p", { textContent: m.why }), ...(s ? [hear(s, m)] : [])]; };
  const weakest = low && kept.findLast((t) => t.score && t.weak === low.name)?.why;
  $("dayHead").replaceChildren(
    top ? lead("Your biggest mistake today", kind(top.kind).name, ...body(top))
      : low ? lead(full.length ? "No clear mistake today" : "Your weakest area today", `${low.name}, ${low.score.toFixed(1)}`, el("p", { textContent: full.length ? "Nothing went wrong that a listener would notice. This area has the most room to grow." : `${weakest ?? low.problem} These answers were scored before mistakes were saved. Your next scored answer will name them.` }))
      : lead("Nothing to correct yet", n ? "Finish a scored exercise to see your mistakes" : "Nothing finished yet today", el("p", { textContent: "Structured Response, Real Situations, Extended Speaking and Refine and Restate are scored. This page then names what went wrong and quotes it." })),
    did ? ring({ done: did, total: session.length, minutes: d.started ? Math.round(((d.ended ?? Date.now()) - d.started) / 60000) : 0 }) : "");

  // What became of the last thing to fix.
  const fix = lastFix();
  $("dayFix").hidden = !fix;
  if (fix) {
    const k = kind(fix.kind), state = !fix.able ? "Not tested" : fix.again ? "It came back" : "It didn't come back";
    $("dayFix").className = `check ${fix.again ? "bad" : fix.able ? "ok" : ""}`;
    $("dayFix").replaceChildren(el("small", { textContent: `Last fix, from ${fix.when}: ${k.short.toLowerCase()}` }), el("b", { textContent: state }),
      el("p", { textContent: !fix.able ? "Nothing you did since could have shown it, so it still stands."
        : fix.again ? `You did it again in ${fix.able === 1 ? "today's answer" : fix.again === fix.able ? `${fix.able === 2 ? "both" : `all ${fix.able}`} answers since` : `${fix.again} of ${fix.able} answers since`}.`
        : `${some(fix.able, "answer")} since without it. One day doesn't prove it's gone, so keep watching for it.` }),
      ...(fix.again && fix.now?.quote ? [el("div", { className: "pairq" }, ...(fix.was.quote ? [el("div", {}, el("small", { textContent: "Then" }), ...quoted(fix.was.quote)), el("div", {}, el("small", { textContent: "Now" }), ...quoted(fix.now.quote))] : quoted(fix.now.quote)))] : []));
  }

  // The rest, in order of how much they cost.
  const rest = list.slice(top ? 1 : 0, 6);
  $("dayWrong").hidden = !rest.length;
  $("dayWrong").replaceChildren(el("h2", { className: "big", textContent: top ? "Also wrong today" : "Also check" }), ...rest.map((x, i) => {
    const past = x.cases[0].s ? history(x.kind) : "";
    return el("article", { className: "fault" }, el("i", { textContent: i + (top ? 2 : 1) }), el("div", {}, el("h3", { textContent: kind(x.kind).name }), ...(past ? [el("small", { textContent: past })] : []), ...body(x)), link(kind(x.kind).go, true));
  }));

  // One thing to do about it.
  const from = top?.cases[0].s, past = top && from ? history(top.kind) : "";
  $("dayNext").hidden = !top && !low;
  if (top) $("dayNext").replaceChildren(el("small", { textContent: "Fix this one first" }), el("h2", { textContent: kind(top.kind).go[1].replace(/^./, (c) => c.toUpperCase()) }), el("p", { textContent: `${kind(top.kind).go[2]}${past ? ` ${past}.` : ""}` }),
    ...(from?.ask ? [el("p", { className: "line", textContent: from.ask })] : []), row(link(kind(top.kind).go)), el("p", { className: "real" }, el("b", { textContent: "In real life: " }), kind(top.kind).real));
  else if (low) $("dayNext").replaceChildren(el("small", { textContent: "Do this next" }), el("h2", { textContent: low.assignment }), el("p", { textContent: "One real conversation is enough." }));

  // Praise only where there is something to point at.
  const good = full.filter((s) => s.worked).sort((a, b) => b.claude - a.claude)[0];
  $("dayGood").hidden = !good;
  if (good) $("dayGood").replaceChildren(el("small", { textContent: "What worked, so do it again" }), ...quoted(good.worked.quote), el("p", { textContent: good.worked.why }), hear(good, good.worked));

  // The numbers, beside the usual ones.
  const past3 = all.filter((s) => s.date < d.date), same = past3.filter((s) => s.rule >= RULE), before = same.length ? same : past3, num = (l) => (l.length ? mean(l).toFixed(1) : "–"), of = (l, k) => l.filter((s) => s.parts && k in s.parts).map((s) => s.parts[k]);
  const areas = AREAS.filter((k) => of(scores, k).length).sort((a, b) => mean(of(scores, a)) - mean(of(scores, b)));
  const free = counted(store.get("measures", [])).filter((m) => ["organize", "talk", "again", "real"].includes(m.drill)), rate = (l) => { const t = l.reduce((a, m) => a + m.length, 0) / 60; return t ? (l.reduce((a, m) => a + (m.fillers * m.length) / 60, 0) / t).toFixed(1) : "–"; };
  $("dayAreas").hidden = !areas.length;
  $("dayAreas").replaceChildren(el("h2", { className: "big", textContent: "Every area, weakest first" }), table(["Area", ["Today", "num"], ["Usual", "num"]], [
    ...areas.map((k) => [el("b", { textContent: areaName(k) }), [num(of(scores, k)), "num big"], [num(of(before, k).slice(-8)), "num dim"]]),
    [el("div", {}, el("b", { textContent: "Filler words per minute" }), el("small", { textContent: "Fewer is better" })), [rate(free.filter((m) => m.date === d.date)), "num big"], [rate(free.filter((m) => m.date < d.date).slice(-8)), "num dim"]],
  ], "areas"), el("p", { className: "note" }, `Usual is the average of up to eight answers before today${before.length && !same.length ? ", scored under earlier rules" : ""}. ` + "One day goes up and down with the topic, so ", el("a", { href: "#progress", textContent: "Progress" }), " is the page that says whether you are improving."));

  // Each answer, with the mistakes marked where they happened.
  $("dayAnswers").hidden = !scores.length;
  $("dayAnswers").replaceChildren(el("h2", { className: "big", textContent: "Your answers, marked" }), ...[...full, ...older].map((s, i) => answerCard(s, nameOf, !i)));

  // Everything recorded today, for whoever wants it.
  const cards = kept.map(card);
  const copy = btn("Copy session", async () => {
    const text = [`SESSION ${d.date}`, `Exercises: ${d.done.map(nameOf).join(", ")}`, ...full.flatMap((s) => s.mistakes.map((m) => `\nMistake, ${nameOf(s.drill)}: ${kind(m.kind).name}. ${m.quote ? `"${m.quote}" ` : ""}${m.why}`)), ...(d.log ?? []).map((l) => `\n${l.drill}. ${l.prompt}\n${l.text}`)].join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; } catch { copy.after(el("textarea", { value: text, readOnly: true })); }
  }, true);
  const every = el("details", { className: "every" }, el("summary", { textContent: `Every recording from today (${cards.length})` }), el("div", { id: "playback" }, ...cards.map((c) => c.box)));
  every.ontoggle = () => { if (every.open) addTones(cards); };
  $("dayAll").replaceChildren(...(cards.length ? [every] : []), ...(cards.length || d.log?.length ? [row(copy)] : []));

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
