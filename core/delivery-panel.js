// The evidence behind the Delivery score: four measures, the key words, and moments to play back.
import { el, table } from "./ui.js";

export function deliveryPanel(v) {
  const play = player();
  return el("section", { className: "delivery" }, el("h2", { textContent: "How your delivery was scored" }),
    table(["Measure", ["Result", ""], ["Score", "num"]], v.parts.map((p) => [el("div", {}, el("b", { textContent: p.name }), el("small", { textContent: p.text })), p.value, [p.score.toFixed(1), "num"]]), "voiced"),
    ...(v.moments.length ? [el("h3", { textContent: v.weak.id === "pauses" ? "Pauses that broke a thought" : "Endings that faded" }), el("div", { className: "d-moments" }, ...v.moments.map((m) => play(m, m.label, el("q", { textContent: m.text }))))] : []),
    ...(v.targets.length >= 3 ? [el("h3", { textContent: "The words that carry your point" }),
      el("p", { className: "dim", textContent: "Claude chose these from the transcript, without hearing you. A solid line means your voice leaned on the word, and a dotted line means it passed like the rest." }),
      el("div", { className: "d-keys" }, ...v.targets.map((t) => play(t, "Play", el("q", {}, ...t.words.flatMap((w, i) => [i === t.at ? el("mark", { className: t.hit ? "hit" : "miss", textContent: w.word, title: t.hit ? "Stressed" : "Not stressed" }) : w.word, " "])))))] : []),
    el("p", { className: "note", textContent: "Emphasis is the least certain measure. In a test on trained actors, it found the stressed word about three times in four. If your ear disagrees, trust your ear." }));
}

// Buttons that play only one stretch of a recording.
function player() {
  const sounds = new Map();
  let now = null;
  return (m, label, ...rest) => el("button", { className: "quiet", onclick: () => {
    if (!sounds.has(m.blob)) sounds.set(m.blob, new Audio(URL.createObjectURL(m.blob)));
    now?.pause();
    now = sounds.get(m.blob);
    const stop = (m.end ?? 1e9) + 0.15;
    now.ontimeupdate = () => { if (now.currentTime >= stop) now.pause(); };
    now.currentTime = Math.max(0, (m.start ?? 0) - 0.1);
    now.play().catch(() => {});
  } }, label, ...rest);
}
