// Catch your fillers: hear up to a minute of your own answer, tap each one, see what you missed, then answer again with silence there.
// The speaker always judges first. The app's count only appears afterwards, and the speaker can overrule it.
import { $, el, store, today, step, row, btn, said, recorder, review, keep, unveil, claim, mmss, wordsOf } from "./ui.js";
import { fillersOf } from "./fillers.js";

const LONGEST = 60, SLOW = 3, EARLY = 1.5; // seconds: the stretch to hear, and how far a tap may fall from the estimated time
const some = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const caughtToday = () => store.get("catches", []).some((c) => c.date === today());

// The stretch with the most to catch, out of everything recorded for this answer.
function busiest(heard) {
  let top = null;
  for (const [r, blob, prompt] of heard) {
    const all = fillersOf(r);
    for (const line of r.lines) {
      const from = Math.max(0, line.start - 0.3), end = r.lines.findLast((l) => l.end <= from + LONGEST)?.end;
      const to = Math.min(r.length, end > from + LONGEST / 2 || end === r.lines.at(-1).end ? end + 0.3 : from + LONGEST);
      const list = all.filter((f) => f.at >= from && f.at <= to);
      if (!top || list.length > top.list.length || (list.length === top.list.length && to - from > top.to - top.from + 5)) top = { r, blob, prompt, from, to, list };
    }
  }
  return top;
}

// Which of the fillers were tapped, in order, each tap used once.
export function match(list, taps) {
  const left = [...taps], hit = new Set();
  for (const f of list) {
    const i = left.findIndex((t) => t >= f.at - EARLY && t <= f.at + SLOW);
    if (i >= 0) { hit.add(f); left.splice(i, 1); }
  }
  return { hit, extra: left.length };
}

export function catchFillers({ steps, at, heard, question, drill }) {
  const before = [...$("drillBody").childNodes], back = () => { claim(null); $("drillBody").replaceChildren(...before); scrollTo(0, 0); };
  const part = busiest(heard), ask = part.prompt || question, long = part.to - part.from;
  const audio = new Audio(URL.createObjectURL(part.blob));
  let until = part.to;
  const playFrom = (a, b) => { until = b; audio.currentTime = Math.max(0, a); claim(audio); audio.play().catch(() => {}); };
  listenPage();

  function listenPage() {
    const taps = [];
    let reached = part.from;
    const fill = el("i"), track = el("div", { className: "ear" }, fill), clock = el("span", { textContent: `0:00 of ${mmss(long)}` });
    const count = el("b", { textContent: "0 tapped" });
    count.setAttribute("role", "status");
    const tap = el("button", { className: "tap", textContent: "Filler", disabled: true }), play = btn("Play", () => (audio.paused ? playFrom(reached >= part.to ? part.from : reached, part.to) : audio.pause()));
    const undo = btn("Undo last tap", () => { taps.pop(); track.lastElementChild !== fill && track.lastElementChild.remove(); drawn(); }, true), finish = btn("I'm finished", () => { audio.pause(); audio.ontimeupdate = null; results(taps, reached); }, true);
    const drawn = () => { count.textContent = `${taps.length} tapped`; undo.disabled = !taps.length; };
    undo.disabled = finish.disabled = true;
    tap.onclick = () => {
      const t = audio.currentTime, mark = el("u");
      taps.push(t);
      mark.style.left = `${((t - part.from) / long) * 100}%`;
      track.append(mark);
      drawn();
    };
    const move = () => {
      const t = Math.min(audio.currentTime, part.to);
      if (!audio.paused) reached = Math.max(part.from, t);
      fill.style.width = `${((reached - part.from) / long) * 100}%`;
      clock.textContent = `${mmss(reached - part.from)} of ${mmss(long)}`;
      if (reached - part.from > 5 || reached >= part.to - 0.1) finish.disabled = false;
      if (t >= part.to) audio.pause();
      if (!audio.paused) requestAnimationFrame(move);
    };
    const stopped = () => { play.textContent = reached >= part.to - 0.1 ? "Play again" : "Play"; tap.disabled = true; if (reached >= part.to - 0.1) finish.classList.remove("quiet"); };
    audio.onplay = () => {
      if (audio.currentTime <= part.from + 0.2) { taps.length = 0; track.replaceChildren(fill); drawn(); } // a second listen starts clean
      play.textContent = "Pause"; tap.disabled = false; tap.focus({ preventScroll: true }); move();
    };
    audio.onpause = stopped;
    audio.onended = () => { reached = part.to; finish.disabled = false; stopped(); };
    step(steps, at, "Tap every time you hear a filler", "Press Play, then tap for um, uh, you know, and like when it adds nothing. “I like it” doesn't count.",
      el("p", { className: "ask", textContent: ask }), track, row(play, clock, count), tap, row(undo, finish, btn("Back to your score", back, true)));
  }

  function results(taps, reached) {
    audio.onplay = audio.onpause = audio.onended = null;
    audio.ontimeupdate = () => { if (audio.currentTime >= until) audio.pause(); };
    const list = part.list.filter((f) => f.at <= reached), { hit, extra } = match(list, taps), wrong = new Set(), box = el("div", { className: "caught" });
    const last = store.get("catches", []).at(-1), secs = Math.max(1, reached - part.from);
    heard.forEach(([, blob]) => unveil(blob));
    const real = () => list.filter((f) => !wrong.has(f)), got = () => real().filter((f) => hit.has(f)).length;
    const rows = list.map((f) => {
      const words = wordsOf(part.r.lines[f.line].text), cut = (a, b) => words.slice(Math.max(0, a), b).join(" "), state = el("small");
      const flip = btn("", () => { wrong.has(f) ? wrong.delete(f) : wrong.add(f); draw(); }, true), hear = btn("Play", () => playFrom(f.at - 2.5, f.at + 2), true);
      hear.setAttribute("aria-label", `Play “${f.text}” at ${mmss(f.at)}`);
      const line = el("div", {}, el("div", {}, el("q", {}, `${f.word > 5 ? "… " : ""}${f.word ? `${cut(f.word - 5, f.word)} ` : ""}`, el("mark", { textContent: cut(f.word, f.word + f.size) }), ` ${cut(f.word + f.size, f.word + f.size + 5)}`), state), row(hear, flip));
      return { f, line, state, flip };
    });
    const draw = () => {
      const n = real().length, c = got();
      const [title, hint] = !n ? ["The app found no fillers here", taps.length ? "You heard some, so trust your ear. Answer again with a silent pause in their place." : "You heard none either. That minute is clean."]
        : c === n ? [`You caught all ${n}`, "Now answer again, with a silent pause wherever one used to be."]
        : [`You caught ${c} of ${n}`, "Play the ones you missed. If the app marked a word that belongs, say so. Then answer again."];
      if (box.isConnected) { $("drillBody").querySelector(".do h2").textContent = title; $("drillBody").querySelector(".do p").textContent = hint; }
      for (const { f, line, state, flip } of rows) {
        const off = wrong.has(f);
        line.className = off ? "off" : hit.has(f) ? "hit" : "miss";
        state.textContent = off ? "Not counted" : hit.has(f) ? "Caught" : "Missed";
        flip.textContent = off ? "Count it" : "Not a filler";
      }
      return [title, hint];
    };
    const save = (more = {}) => { // one entry for each round, filled in as it goes on
      const all = store.get("catches", []), entry = { id: part.from + taps.length + secs, date: today(), drill, found: real().length, caught: got(), secs: Math.round(secs), ...more };
      store.set("catches", [...all.filter((c) => c.id !== entry.id || c.date !== entry.date), entry].slice(-200));
    };
    const [title, hint] = draw();
    box.append(...rows.map((x) => x.line));
    step(steps, at, title, hint, box,
      ...(extra && list.length ? [el("p", { className: "note", textContent: `You also tapped ${extra === 1 ? "once" : `${extra} times`} where the app found nothing. Speech recognition leaves some fillers out, so your ear may be right.` })] : []),
      ...(last?.found ? [el("p", { className: "note", textContent: `Last time you caught ${last.caught} of ${last.found}.` })] : []),
      row(...(list.length || taps.length ? [btn("Answer again", () => { save(); second(real().length, secs, save); })] : []), btn("Back to your score", () => { save(); back(); }, Boolean(list.length || taps.length))));
  }

  function second(count, secs, save) {
    const aim = Math.min(60, Math.max(20, Math.round(secs / 10) * 10)), prompt = el("p", { className: "ask", textContent: ask });
    step(steps, at, "Answer again, and pause instead", `When a filler is coming, close your mouth and let the silence stand. Take about ${aim} seconds.`, prompt,
      recorder("Record second answer", (r, blob) => {
        keep("Catching fillers: second answer", blob, ask);
        const now = fillersOf(r).length;
        const guess = (name) => {
          save({ again: now, againSecs: Math.round(r.length), guess: name });
          step(steps, at, `${count} before, ${now} this time`, `That is ${count} in ${some(Math.round(secs), "second")}, then ${now} in ${some(Math.round(r.length), "second")}. You guessed ${name.toLowerCase()}.`,
            review(r, blob), row(btn("Back to your score", back), btn("Answer once more", () => second(count, secs, save), true)));
        };
        step(steps, at, "How many fillers that time?", "Play it, then choose. The app's count comes after your answer.", el("audio", { controls: true, src: URL.createObjectURL(blob) }),
          row(...["0", "1", "2", "3", "4", "5", "6 or more"].map((n) => btn(n, () => guess(n), true))));
      }, { aim, read: prompt, least: 8, track: false }), row(btn("Back to your score", back, true)));
  }
}
