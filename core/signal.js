// A live picture of the voice while it speaks: a line that rises and falls with pitch, and one word that says whether it is moving.
import { el } from "./ui.js";
import { RATE } from "./audio.js";
import { pitchTrack, spreadOf } from "./delivery.js";

const WINDOW = 8, SHOWN = 6; // seconds judged, and seconds drawn
const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

// The pitch right now, or 0 when there is no clear voice.
export function pitchNow(sound, rate) {
  const n = Math.floor((sound.length * RATE) / rate), x = new Float32Array(n), step = rate / RATE;
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.floor((i + 1) * step));
    for (let j = a; j < b; j++) x[i] += sound[j] / (b - a);
  }
  const found = pitchTrack(x).filter((v) => v > 0);
  return found.length > 1 ? middle(found) : 0;
}

// "usual" is how far this voice normally moves, in semitones. Moving means going beyond it.
export function signal(usual) {
  const word = el("b", { textContent: "Ready" }), canvas = el("canvas", { width: 1200, height: 260 }), pen = canvas.getContext("2d");
  const box = el("div", { className: "signal" }, canvas, el("div", {}, word, el("span", { textContent: "The line follows your pitch. Green means it is moving more than usual." })));
  canvas.setAttribute("aria-hidden", "true");
  let seen = [];
  const draw = (now, mid) => {
    pen.clearRect(0, 0, 1200, 260);
    pen.strokeStyle = getComputedStyle(box).getPropertyValue("--line"); pen.lineWidth = 2;
    pen.beginPath(); pen.moveTo(0, 130); pen.lineTo(1200, 130); pen.stroke();
    pen.strokeStyle = getComputedStyle(box).color; pen.lineWidth = 9; pen.lineCap = pen.lineJoin = "round";
    pen.beginPath();
    let last = null;
    for (const p of seen) {
      const x = 1200 - ((now - p.t) / SHOWN) * 1200, y = 130 - Math.max(-10, Math.min(10, 12 * Math.log2(p.v / mid))) * 12;
      if (last && p.t - last < 0.16) pen.lineTo(x, y); else pen.moveTo(x, y);
      last = p.t;
    }
    pen.stroke();
  };
  const hear = (sound, rate, now) => {
    if (seen.length && now < seen.at(-1).t) seen = []; // a new recording
    const v = pitchNow(sound, rate), mid = seen.length ? middle(seen.map((p) => p.v)) : v;
    // A jump of most of an octave is nearly always a tracking mistake.
    if (v && (seen.length < 8 || Math.abs(Math.log2(v / mid)) < 0.85)) seen.push({ t: now, v });
    seen = seen.filter((p) => now - p.t < WINDOW);
    if (!seen.length) return;
    draw(now, mid);
    if (seen.length < 20) { word.textContent = "Listening"; box.dataset.state = ""; return; }
    const moving = spreadOf(seen.map((p) => 12 * Math.log2(p.v / mid))) > usual;
    box.dataset.state = moving ? "moving" : "flat";
    word.textContent = moving ? "Moving" : "Flat";
  };
  return { box, hear };
}
