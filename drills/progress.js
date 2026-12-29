// Progress: the week, the mistakes that keep returning, every area over time, any two answers side by side, and the same five questions recorded a month apart.
import { $, el, store, day, today, dayName, recorder, measure, textOf, row, btn, table, stats, split, said, mmss, secs, counted } from "../core/ui.js";
import { saveTake, allTakes, clearTakes, clearAnswers } from "../core/archive.js";
import { week, standing } from "../core/progress.js";
import { onWords, withVoice, areaName, AREAS } from "../core/score.js";
import { RULE, reviewed, rank, kind, could, made, hear, quoted, loadAnswers } from "../core/mistakes.js";
import { answerBody } from "../core/report.js";

/* ---------- The week ---------- */
const ago = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); };
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// Totals over total time, so a three-second recording doesn't weigh as much as a two-minute talk.
const rate = (read) => (l) => l.reduce((n, m) => n + read(m), 0) / Math.max(l.reduce((n, m) => n + m.length, 0) / 60, 1 / 60);
const each = (read) => (l) => mean(l.map(read));
export const FREE = ["organize", "talk", "again", "real"]; // exercises in the speaker's own words, so weeks can be compared
const ENOUGH = 3; // recordings needed in each week before a change means anything
// Name, how to read it from a list of recordings, which direction is better, how to print it.
const ROWS = [
  ["Time to first word", each((m) => m.wait), 0, secs],
  ["Pauses mid-sentence, per minute", rate((m) => m.mid), -1, (n) => n.toFixed(1)],
  ["Filler words per minute", (l) => { const c = counted(l); return c.length ? rate((m) => (m.fillers * m.length) / 60)(c) : null; }, -1, (n) => n.toFixed(1)],
  ["Words per sentence", each((m) => m.average), 0, (n) => n.toFixed(0)],
  ["Words per minute", rate((m) => m.words), 0, (n) => n.toFixed(0)],
];
const change = (now, before, way) => {
  if (!way) return "For reference";
  if (Math.abs(now - before) < Math.max(Math.abs(before) * 0.1, 0.1)) return "About the same";
  return (now - before) * way > 0 ? "Improved" : "Slipped";
};

// Daily averages over two weeks, as a small line.
function trend(all, read) {
  const points = Array.from({ length: 14 }, (_, i) => { const list = all.filter((m) => m.date === ago(13 - i)); const v = list.length ? read(list) : null; return v === null ? null : [i, v]; }).filter(Boolean);
  if (points.length < 2) return "";
  const ys = points.map((p) => p[1]), low = Math.min(...ys), high = Math.max(...ys), at = ([i, v]) => [4 + i * 7, 26 - ((v - low) / (high - low || 1)) * 20].map((n) => n.toFixed(1));
  const box = el("span", { className: "trend" }), [x, y] = at(points.at(-1));
  box.innerHTML = `<svg viewBox="0 0 100 32" width="100" height="32" aria-hidden="true"><polyline points="${points.map((p) => at(p).join()).join(" ")}"/><circle cx="${x}" cy="${y}" r="3.5"/></svg>`;
  return box;
}

function report() {
  const all = store.get("measures", []).filter((m) => FREE.includes(m.drill)), scores = store.get("scores", []);
  const now = (l) => l.filter((x) => x.date > ago(7)), before = (l) => l.filter((x) => x.date <= ago(7) && x.date > ago(14));
  const a = now(all), b = before(all), fair = a.length >= ENOUGH && b.length >= ENOUGH, count = (n) => ["No", "One", "Two", "Three", "Four", "Five", "Six"][n] ?? n;
  const results = ROWS.map(([name, read, way, print]) => {
    const n = a.length ? read(a) : null, p = b.length ? read(b) : null;
    return { name, n, p, print, read, verdict: fair && n !== null && p !== null ? change(n, p, way) : "" };
  });
  // Areas and mistakes join the verdict once both weeks have enough answers scored under the same rules.
  const sa = now(scores).filter((s) => s.rule >= RULE), sb = before(scores).filter((s) => s.rule >= RULE), moved = [];
  for (const k of AREAS) { const [x, y] = [sa, sb].map((l) => l.filter((s) => k in s.parts).map((s) => s.parts[k])); if (x.length >= ENOUGH && y.length >= ENOUGH && Math.abs(mean(x) - mean(y)) >= 0.4) moved.push([areaName(k).toLowerCase(), mean(x) > mean(y)]); }
  for (const { kind: k } of rank([...sa, ...sb])) { const [x, y] = [sa, sb].map((l) => l.filter((s) => could(k, s))), often = (l) => l.filter((s) => made(k, s)).length / l.length; if (k !== "fillers" && x.length >= ENOUGH && y.length >= ENOUGH && Math.abs(often(x) - often(y)) >= 0.34) moved.push([`“${kind(k).short.toLowerCase()}”`, often(x) < often(y)]); }
  const named = (v) => results.filter((r) => r.verdict === v).map((r) => r.name.split(",")[0].toLowerCase());
  const up = [...named("Improved"), ...moved.filter((m) => m[1]).map((m) => m[0])], down = [...named("Slipped"), ...moved.filter((m) => !m[1]).map((m) => m[0])];
  const list = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0]);
  const title = !a.length ? "No recordings this week" : !fair ? "Building your first comparison"
    : up.length ? `${count(up.length)} ${up.length === 1 ? "thing" : "things"} improved this week` : down.length ? "A harder week than the last one" : "Steady compared with last week";
  const line = !a.length ? "Record an answer in Structured Response, Real Situations, Extended Speaking or Refine and Restate to begin this week's report."
    : !fair ? `A fair comparison needs ${ENOUGH} answers in each of two weeks. You have ${a.length} from the last seven days and ${b.length} from the seven before.`
    : (up.length ? `Better: ${list(up)}. ` : "") + (down.length ? `Worse: ${list(down)}.` : "Nothing slipped, so keep the same routine.");
  const rows = results.map((r) => { const v = el("span", { className: r.verdict === "Improved" ? "up" : r.verdict === "Slipped" ? "down" : "dim", textContent: r.verdict });
    return [r.name, [r.p === null ? "–" : r.print(r.p), "num"], [r.n === null ? "–" : r.print(r.n), "num"], [trend(all, r.read), "opt num"], [v, "num"]]; });

  // Weeks are compared on the words alone unless every score in both includes delivery.
  const recent = now(scores), old = before(scores), both = [...recent, ...old], alike = both.every(withVoice), value = alike ? (s) => s.claude : onWords;
  const heard = recent.filter((s) => s.voice), earlier = old.filter((s) => s.voice), spoken = (l) => mean(l.map((s) => s.parts.voice)).toFixed(1);
  const order = [...recent].sort((x, y) => y.claude - x.claude), gap = recent.length ? mean(recent.map((s) => s.mine - s.claude)) : 0;
  const answer = (name, s) => el("div", {}, el("h3", { textContent: name }), el("p", { className: "line", textContent: s.q || "An earlier answer" }), el("p", { className: "note", textContent: `${s.claude.toFixed(1)}, ${dayName(s.date)}` }));
  return [[
    el("div", { className: "lead" }, el("h2", { textContent: title }), el("p", { textContent: line }), week(), el("p", { className: "note", textContent: standing() }))], [el("h2", { className: "big", textContent: "This week in numbers" }),
    a.length ? table(["Answers in your own words", ["Week before", "num"], ["Last 7 days", "num"], ["Two weeks", "opt num"], ["", "num"]], rows) : "",
    ...(recent.length ? [el("div", { className: "answers" },
      el("div", {}, el("h3", { textContent: "Average score" }), el("p", { className: "figure", textContent: mean(recent.map(value)).toFixed(1) }),
        el("p", { className: "note", textContent: `${!alike && both.some(withVoice) ? "Words only, because some of these scores were made without delivery. " : ""}${old.length ? `The week before: ${mean(old.map(value)).toFixed(1)}. ` : ""}You rated yourself ${Math.abs(gap) < 0.3 ? "about the same as Claude did" : `${Math.abs(gap).toFixed(1)} ${gap < 0 ? "lower" : "higher"} than Claude did`}.` })),
      ...(heard.length ? [el("div", {}, el("h3", { textContent: "Average delivery" }), el("p", { className: "figure", textContent: spoken(heard) }), el("p", { className: "note", textContent: `${earlier.length ? `The week before: ${spoken(earlier)}. ` : ""}Your pitch moved across ${mean(heard.map((s) => s.voice.pitch)).toFixed(1)} semitones on average.` }))] : []),
      answer(order.length > 1 ? "Strongest answer" : "Scored answer", order[0]), ...(order.length > 1 ? [answer("Weakest answer", order.at(-1))] : []))] : []),
  ]];
}

/* ---------- The mistakes that keep returning ---------- */
const SHOWN = 12;
function habits() {
  const all = reviewed().slice(-SHOWN), head = el("h2", { className: "big", textContent: "The mistakes that keep coming back" });
  if (!all.length) return [head, el("p", { textContent: "Your next scored answer starts this. Each mistake gets a row, and each answer a mark, so you can watch a habit fade or stay." })];
  const lines = rank(all).map(({ kind: id }) => {
    const able = all.filter((s) => could(id, s)), hit = able.filter((s) => made(id, s)), half = able.slice(-5);
    return { id, able, hit, late: half.filter((s) => made(id, s)).length / half.length };
  }).sort((a, b) => b.late - a.late || b.hit.length - a.hit.length).slice(0, 8);
  const since = all.length === 1 ? "Only one answer so far, so there is no pattern yet." : `Your last ${all.length} scored answers, oldest on the left.`;
  return [head, el("p", { className: "dots-key" }, `${since} `, el("i", { className: "dot hit" }), " made the mistake ", el("i", { className: "dot" }), " didn't ", el("i", { className: "dot none" }), " couldn't tell"),
    el("div", { className: "habits" }, ...lines.map(({ id, able, hit }) => {
      const box = el("details", {}, el("summary", {}, el("b", { textContent: kind(id).short }), el("span", { className: "dots", role: "img", ariaLabel: `Made in ${hit.length} of ${able.length} answers` }, ...all.map((s) => {
        const c = !could(id, s) ? "none" : made(id, s) ? "hit" : "";
        return el("i", { className: `dot ${c}`, title: `${dayName(s.date)}: ${c === "hit" ? "made it" : c ? "couldn't tell" : "didn't"}. ${s.q}` });
      })), el("span", { className: "dim", textContent: `${hit.length} of ${able.length}` })));
      box.append(...hit.slice(-3).reverse().map((s) => { const m = s.mistakes.find((x) => x.kind === id); return el("div", { className: "case" }, el("small", { textContent: `${dayName(s.date)}. ${s.q}` }), ...quoted(m.quote), el("p", { textContent: m.why }), hear(s, m)); }),
        el("a", { className: "go quiet", href: `#${kind(id).go[0]}`, textContent: `Train it: ${kind(id).go[1]}` }));
      return box;
    }))];
}

/* ---------- Every area, answer by answer ---------- */
function areas(nameOf) {
  const scores = store.get("scores", []).filter((s) => s.parts).slice(-30), head = el("h2", { className: "big", textContent: "Every area over time" });
  const have = AREAS.map((k) => [k, scores.filter((s) => k in s.parts)]).filter(([, l]) => l.length);
  if (!have.length) return [head, el("p", { textContent: "A line for each area starts with your first scored answer." })];
  const old = scores.some((s) => !(s.rule >= RULE));
  const chart = ([k, l]) => {
    const W = 260, H = 120, lo = 2, hi = 8, x = (i) => (l.length === 1 ? W / 2 : 10 + (i / (l.length - 1)) * (W - 20)), y = (v) => H - 6 - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (H - 12), at = l.map((s, i) => [x(i), y(s.parts[k])]);
    const plot = el("div", { className: "plot" }), tip = el("p", { className: "tipline" }), last = l.at(-1).parts[k];
    const rest = l.length === 1 ? `One answer, ${dayName(l[0].date)}` : `First ${l[0].parts[k].toFixed(1)}, latest ${last.toFixed(1)}`;
    plot.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${areaName(k)}: ${l.map((s) => s.parts[k].toFixed(1)).join(", ")}"><line x1="0" x2="${W}" y1="${y(5)}" y2="${y(5)}"/><text x="0" y="${y(5) - 4}">5, average</text><polyline points="${at.map((p) => p.map((n) => n.toFixed(1)).join()).join(" ")}"/>${at.map(([a, b], i) => `<circle class="${l[i].rule >= RULE ? "" : "old"}" cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4"/>`).join("")}</svg>`;
    tip.textContent = rest;
    const dots = [...plot.querySelectorAll("circle")];
    plot.onpointermove = plot.onpointerdown = (e) => { // the nearest answer, so the dots needn't be hit exactly
      const r = plot.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W, i = at.reduce((b, p, n) => (Math.abs(p[0] - px) < Math.abs(at[b][0] - px) ? n : b), 0);
      dots.forEach((c, n) => c.setAttribute("r", n === i ? 6 : 4));
      tip.textContent = `${l[i].parts[k].toFixed(1)} on ${dayName(l[i].date)}, ${nameOf(l[i].drill)}`;
    };
    plot.onpointerleave = () => { dots.forEach((c) => c.setAttribute("r", 4)); tip.textContent = rest; };
    return el("figure", {}, el("figcaption", {}, el("h3", { textContent: areaName(k) }), el("b", { textContent: mean(l.slice(-3).map((s) => s.parts[k])).toFixed(1) })), plot, tip);
  };
  const used = have.map(([k]) => k);
  return [head, el("p", { className: "dim", textContent: `The large number is the average of your last three answers. One answer can swing by a point, so look at the direction.${old ? " Hollow dots were scored under earlier rules, so don't compare them with the filled ones." : ""}` }),
    el("div", { className: "multiples" }, ...have.map(chart)),
    el("details", { className: "every" }, el("summary", { textContent: "Show the numbers" }), el("div", { className: "wide-table" }, table(["Answer", ...used.map((k) => [areaName(k), "num"])], [...scores].reverse().map((s) => [`${dayName(s.date)}, ${nameOf(s.drill)}${s.rule >= RULE ? "" : " (earlier rules)"}`, ...used.map((k) => [k in s.parts ? s.parts[k].toFixed(1) : "–", "num"])]))))];
}

/* ---------- Any two answers, side by side ---------- */
function thenNow(nameOf) {
  const all = reviewed().filter((s) => s.text), head = el("h2", { className: "big", textContent: "Then and now" });
  if (all.length < 2) return [head, el("p", { textContent: all.length ? "One more scored answer and you can put two side by side here." : "After two scored answers, you can put any two side by side here: the words, the mistakes and the recording." })];
  const now = all.length - 1, first = all.findIndex((s) => s.drill === all[now].drill), pick = [first < now ? first : 0, now], box = el("div");
  const choose = (n) => {
    const list = el("select", { ariaLabel: n ? "Newer answer" : "Older answer" }, ...all.map((s, i) => el("option", { value: i, selected: i === pick[n], textContent: `${dayName(s.date)}, ${s.claude.toFixed(1)}: ${s.q}` })));
    list.onchange = () => { pick[n] = Number(list.value); draw(); };
    return list;
  };
  const draw = () => {
    const two = pick.map((i) => all[i]), both = AREAS.filter((k) => two.some((s) => k in s.parts)), cell = (s, k) => [k in s.parts ? s.parts[k].toFixed(1) : "–", "num big"];
    const side = (s, n) => el("div", {}, el("small", { textContent: n ? "Now" : "Then" }), choose(n), el("p", { className: "line ask2", textContent: s.q }), ...answerBody(s));
    box.replaceChildren(el("div", { className: "split even" }, side(two[0], 0), side(two[1], 1)),
      table(["Area", [`Then, ${dayName(two[0].date)}`, "num"], [`Now, ${dayName(two[1].date)}`, "num"]], [["Score", [two[0].claude.toFixed(1), "num big"], [two[1].claude.toFixed(1), "num big"]], ...both.map((k) => [areaName(k), cell(two[0], k), cell(two[1], k)])], "areas"));
  };
  draw();
  const drop = btn("Delete saved answer recordings", async () => {
    if (!drop.dataset.sure) { drop.dataset.sure = 1; drop.textContent = "Select again to delete them permanently"; return; }
    await clearAnswers(); loadAnswers(); draw(); drop.remove();
  }, true);
  return [head, el("p", { className: "dim", textContent: "Two answers can't prove a trend, but they let you hear the difference." }), box, el("p", { className: "note", textContent: "Recordings of scored answers stay in this browser for 30 days, and the best one of each week stays longer." }), row(drop)];
}

/* ---------- The benchmark ---------- */
const BENCHMARK = ["What's something you changed your mind about?", "What did you think of the last thing you watched?", "What are you building, and why?", "Is college worth it?", "What happened to you this week?"];
const later = (iso, n) => { const d = new Date(`${iso}T12:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };

async function benchmark(box) {
  let takes;
  try { takes = await allTakes(); } catch (e) { console.warn(e); box.replaceChildren(el("p", { textContent: "This browser doesn't allow recordings to be saved here, so the benchmark isn't available." })); return; }
  const of = (q) => takes.filter((t) => t.q === q).sort((a, b) => (a.date < b.date ? -1 : 1)), again = () => benchmark(box);
  const answered = BENCHMARK.filter((q) => of(q).length).length, first = takes.map((t) => t.date).sort()[0];
  const rows = BENCHMARK.map((q) => {
    const mine = of(q), last = mine.at(-1), due = last && later(last.date, 30), open = mine.length > 1 ? "Compare" : "Listen";
    const note = !last ? "Not recorded" : due <= today() ? "Ready to record again" : `Recorded ${dayName(last.date)}. Record again on ${dayName(due)}.`;
    return [el("div", {}, el("b", { textContent: q }), el("small", { textContent: note })),
      [el("div", { className: "row" }, ...(last ? [btn(open, () => compare(q, mine), true)] : []), ...(!last || due <= today() ? [btn("Record", () => ask(q))] : [])), "num"]];
  });
  box.replaceChildren(
    el("p", { textContent: !answered ? "Answer the same five questions once a month, about a minute each, with no preparation. The first set is your starting point, and every later set is heard beside it."
      : answered < BENCHMARK.length ? `${answered} of ${BENCHMARK.length} recorded. Finish the set so that every question has a starting point.` : `Your starting point is saved from ${dayName(first)}.` }),
    table(["Question", ""], rows, "list modes"),
    el("p", { className: "note", textContent: "Benchmark recordings are saved in this browser on this device. Clearing the browser's site data removes them." }),
    ...(takes.length ? [row(remove())] : []));

  function remove() {
    const b = btn("Delete benchmark recordings", async () => {
      if (b.dataset.sure) { await clearTakes(); return again(); }
      b.dataset.sure = 1; b.textContent = "Select again to delete all of them permanently";
    }, true);
    return b;
  }
  function ask(q) {
    const line = el("p", { className: "ask", textContent: q });
    box.replaceChildren(line, el("p", { className: "dim", textContent: "Speak for about a minute, as if a friend had just asked. Record it once and keep it, even if it goes badly. A rough starting point makes the later comparison more useful." }),
      recorder("Record answer", async (r, blob) => {
        const take = { q, date: today(), blob, numbers: measure(r), text: textOf(r) };
        try { await saveTake(take); } catch (e) { console.warn(e); box.append(el("p", { textContent: "The recording couldn't be saved. The browser may be out of space for this page." })); return; }
        again();
      }, { aim: 60, read: line }), row(btn("Back to questions", again, true)));
    box.scrollIntoView({ block: "start" });
  }
  function compare(q, mine) {
    const side = (name, t) => { const m = t.numbers; return [el("h2", { textContent: `${name}, ${dayName(t.date)}` }), el("audio", { controls: true, src: URL.createObjectURL(t.blob) }),
      stats([["Length", mmss(m.length)], ["Time to first word", secs(m.wait)], ["Filler words per minute", m.fillers.toFixed(1)], ["Pauses mid-sentence", m.mid], ["Words per minute", Math.round(m.pace)]]), said(t.text)]; };
    const before = mine[0], after = mine.at(-1);
    box.replaceChildren(el("p", { className: "ask", textContent: q }),
      mine.length > 1 ? Object.assign(split(side("First", before), side("Latest", after)), { className: "split even" }) : el("div", {}, ...side("Starting point", before)), row(btn("Back to questions", again, true)));
    box.scrollIntoView({ block: "start" });
  }
}

export function progressPage(nameOf) {
  loadAnswers();
  $("habits").replaceChildren(...habits());
  $("areas").replaceChildren(...areas(nameOf));
  $("thenNow").replaceChildren(...thenNow(nameOf));
  const [lead, numbers] = report();
  $("weekly").replaceChildren(...lead);
  $("weekNumbers").hidden = !store.get("measures", []).length;
  $("weekNumbers").replaceChildren(...numbers);
  benchmark($("benchmark"));
}
