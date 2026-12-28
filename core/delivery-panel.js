// Shows the delivery reading for one recording: one thing to work on, then the measures behind it.
import { decode } from "./audio.js";
import { analyzeDelivery } from "./delivery.js";
import { el } from "./ui.js";

// Returns the panel right away and fills it in when the measuring is done.
export function deliveryPanel(result, blob) {
  const box = el("section", { className: "delivery" }, el("h2", { textContent: "How it sounded" }), el("p", { className: "dim", textContent: "Measuring your delivery" }));
  box.setAttribute("aria-live", "polite");
  setTimeout(async () => {
    let d;
    try { d = analyzeDelivery(await decode(blob), result); } catch { d = { ok: false, reason: "Delivery couldn't be measured for this recording." }; }
    box.replaceChildren(el("h2", { textContent: "How it sounded" }), ...(d.ok ? full(d, blob) : [el("p", { className: "dim", textContent: d.reason })]));
  }, 30);
  return box;
}

function full(d, blob) {
  const { focus: f } = d;
  const card = f
    ? el("div", { className: "d-focus" }, el("h3", { textContent: f.title }), el("p", { textContent: f.text }),
        ...(d.moments.length ? [moments(d.moments, blob)] : []),
        el("p", { className: "d-ask", textContent: f.question }), el("p", {}, el("b", { textContent: "Try this: " }), f.tryThis))
    : el("p", { textContent: "Nothing in your delivery stood out as a problem. Keep your attention on what you're saying." });
  const tone = d.tone ? [el("p", { className: "d-tone" }, el("b", { textContent: d.tone.label }), d.tone.text)] : [];
  return [...tone, card, el("dl", { className: "d-list" }, ...d.measures.map((m) =>
    el("div", { className: f?.id === m.id ? "on" : "" }, el("dt", { textContent: m.label }), el("dd", {}, el("b", { textContent: m.value }), el("span", { textContent: m.text })))))];
}

// Plays only the end of the phrase, so the fade is easy to hear.
function moments(list, blob) {
  const audio = new Audio(URL.createObjectURL(blob));
  let stop = Infinity;
  audio.ontimeupdate = () => { if (audio.currentTime >= stop) audio.pause(); };
  return el("div", { className: "d-moments" }, ...list.map((m) => el("button", { className: "quiet",
    onclick: () => { stop = m.end; audio.currentTime = m.start; audio.play().catch(() => {}); } },
    `Play ${m.label}`, ...(m.text ? [el("q", { textContent: `… ${m.text}` })] : []))));
}
