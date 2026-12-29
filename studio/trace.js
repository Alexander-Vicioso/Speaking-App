// The voice line. One drawing that stays on screen from the first word to the score:
// it follows the voice live, then becomes the whole recording, then carries the marks and the words.
// Height is pitch, thickness is loudness, and a gap is a pause.
import { frames } from "../core/emphasis.js";
import { features } from "../core/delivery.js";
import { pitchNow } from "../core/signal.js";

const middle = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const share = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };
const limit = (v, a, b) => Math.min(b, Math.max(a, v));
const still = matchMedia("(prefers-reduced-motion: reduce)");
const LIVE = 9, HEAD = 0.8; // seconds shown while recording, and where "now" sits
const READABLE = 13; // the words are written under the line when this many seconds or fewer are in view

// The whole recording as points { t, v: semitones from this voice's middle or null, l: loudness 0 to 1 }.
export function pointsOf(samples) {
  const f = features(samples), level = frames(samples).level, top = share(level, 0.97), out = [];
  for (let i = 0; i < level.length; i += 2) out.push({ t: i / 100, v: f.pitch[i] ? 12 * Math.log2(f.pitch[i] / f.mid) : null, l: limit((level[i] - top + 32) / 32, 0, 1) });
  // Evened over a tenth of a second, inside each voiced stretch.
  const raw = out.map((p) => p.v);
  out.forEach((p, i) => { if (p.v !== null) { const near = raw.slice(Math.max(0, i - 2), i + 3).filter((v) => v !== null); p.v = near.reduce((a, b) => a + b, 0) / near.length; } });
  return out;
}

export function trace(canvas) {
  const pen = canvas.getContext("2d");
  let points = [], marks = { pauses: [], pins: [], words: [], focus: null }, view = [0, LIVE], live = null, head = null, frame = 0, glide = null, ready = 1;
  const color = (n) => getComputedStyle(canvas).getPropertyValue(n).trim();
  let ink = {};
  const paint = () => { ink = Object.fromEntries(["line", "ink", "dim", "accent", "body", "warn", "stop", "raise", "grid", "point", "reason", "example", "pushback", "voice"].map((n) => [n, color(`--${n}`)])); };

  const redraw = () => { frame ||= requestAnimationFrame(draw); };
  function draw(now) {
    frame = 0;
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = devicePixelRatio || 1;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, w, h);
    if (live) { const t = live.t + Math.min(0.15, (performance.now() - live.at) / 1000); view = [t - LIVE * HEAD, t + LIVE * (1 - HEAD)]; head = t; }
    if (glide) {
      const k = Math.min(1, (now - glide.from) / glide.ms), e = 1 - (1 - k) ** 3;
      view = [glide.a[0] + (glide.b[0] - glide.a[0]) * e, glide.a[1] + (glide.b[1] - glide.a[1]) * e];
      if (k === 1) glide = null;
    }
    const [a, b] = view, span = b - a, x = (t) => ((t - a) / span) * w, foot = 46, roof = marks.pins.length ? 54 : 14, mid = roof + (h - foot - roof) / 2, tall = (h - foot - roof) / 2 - 6;
    const y = (v) => mid - (limit(v, -11, 11) / 11) * tall * 0.86;

    // the grid: one column is a second, or more when a long recording is in view, and it moves with the voice
    const col = [1, 2, 5, 10, 15, 30, 60].find((s) => (s / span) * w >= 34) ?? 120;
    pen.fillStyle = ink.grid;
    for (let t = Math.ceil(a / col) * col; t < b; t += col) pen.fillRect(Math.round(x(t)), 0, 1, h);
    for (let k = -2; k <= 2; k++) if (k) pen.fillRect(0, Math.round(mid + (k * tall) / 2.2), w, 1);
    // where each part was said
    for (const p of marks.pins) { pen.fillStyle = ink[p.id]; pen.globalAlpha = p.on ? 0.75 : 0.3; pen.fillRect(x(p.t), roof - 4, Math.max(4, x(p.end) - x(p.t)), h - foot - roof + 10); }
    pen.globalAlpha = 1;
    // the resting line
    pen.strokeStyle = ink.line; pen.lineWidth = 1.5; pen.beginPath(); pen.moveTo(0, mid); pen.lineTo(w, mid); pen.stroke();
    // pauses, as brackets on the resting line
    pen.font = `500 13px ${getComputedStyle(canvas).fontFamily}`; pen.textBaseline = "alphabetic";
    for (const p of marks.pauses) {
      const l = x(p.start), r = x(p.end);
      if (r < 0 || l > w) continue;
      pen.strokeStyle = pen.fillStyle = p.broke ? ink.warn : ink.dim; pen.lineWidth = p.broke ? 3 : 2;
      pen.beginPath(); pen.moveTo(l + 2, mid - 6); pen.lineTo(l + 2, mid + 6); pen.moveTo(l + 2, mid); pen.lineTo(r - 2, mid); pen.moveTo(r - 2, mid - 6); pen.lineTo(r - 2, mid + 6); pen.stroke();
      const s = `${(p.end - p.start).toFixed(1)}s`, m = pen.measureText(s).width;
      if (r - l > m + 10) pen.fillText(s, (l + r - m) / 2, mid - 10);
    }
    // the voice: a soft body for loudness, and a line through it for pitch
    const seen = points.filter((p) => p.t >= a - 0.3 && p.t <= b + 0.3), every = Math.max(1, Math.floor(seen.length / (w * 1.2)));
    const body = Math.min(26, tall * 0.42), edge = [];
    let runs = [], carry = 0, was = 0;
    for (let i = 0; i < seen.length; i += every) {
      const p = seen[i];
      if (p.t - was > 0.3 && edge.length) runs.push(edge.splice(0)); // nothing was measured in between
      was = p.t;
      if (p.v !== null) carry += (p.v - carry) * (every > 1 || !live ? 0.35 : 0.6);
      if (p.l > 0.12) { edge.push([x(p.t), y(carry), 1.5 + p.l * body]); } else if (edge.length) runs.push(edge.splice(0));
    }
    if (edge.length) runs.push(edge);
    const on = marks.focus, inside = (px) => !on || (px >= x(on[0]) - 2 && px <= x(on[1]) + 2);
    pen.fillStyle = ink.body;
    for (const r of runs) {
      if (r.length < 2) continue;
      pen.beginPath();
      r.forEach(([px, py, s], i) => (i ? pen.lineTo(px, py - s) : pen.moveTo(px, py)));
      for (let i = r.length - 1; i >= 0; i--) pen.lineTo(r[i][0], r[i][1] + r[i][2]);
      pen.closePath(); pen.fill();
    }
    pen.lineCap = pen.lineJoin = "round";
    let last = null, from = null;
    const beat = points.length > 1 ? points[1].t - points[0].t : 0.02;
    const wide = span > 60 ? 1.6 : span > 25 ? 2.2 : 3.4;
    for (let i = 0; i < seen.length; i += every) {
      const p = seen[i];
      if (p.v === null) { continue; }
      const px = x(p.t), py = y(p.v);
      if (last && p.t - last.t < (live ? 0.2 : Math.max(0.09, beat * (every + 2))) && Math.abs(p.v - last.v) < 7) {
        pen.strokeStyle = inside(px) ? ink.accent : ink.dim; pen.globalAlpha = inside(px) ? 1 : 0.45; pen.lineWidth = wide + p.l * wide * 0.6;
        const lx = x(last.t), ly = y(last.v), mx = (lx + px) / 2, my = (ly + py) / 2; // curves through the halfway points, so the line has no corners
        pen.beginPath(); pen.moveTo(...(from ?? [lx, ly])); pen.quadraticCurveTo(lx, ly, mx, my); pen.stroke();
        from = [mx, my];
      } else from = null;
      last = p;
    }
    pen.globalAlpha = 1;

    // pins: where each part of the answer was found
    const rows = [-99, -99];
    pen.font = `600 14px ${getComputedStyle(canvas).fontFamily}`;
    for (const p of [...marks.pins].sort((m, n) => m.t - n.t)) {
      const px = x(p.t), wd = pen.measureText(p.label).width + 18;
      if (px < -wd || px > w) continue;
      const left = limit(px - 1, 0, w - wd), r = rows[0] <= left ? 0 : 1;
      if (rows[r] > left) continue;
      rows[r] = left + wd + 6;
      pen.fillStyle = ink[p.id]; pen.fillRect(px, r * 26 + 20, 3, roof - r * 26 - 20);
      pen.beginPath(); pen.roundRect(left, r * 26, wd, 23, 5); pen.fill();
      if (p.on) { pen.strokeStyle = ink.ink; pen.lineWidth = 2; pen.stroke(); }
      pen.fillStyle = ink.ink; pen.fillText(p.label, left + 9, r * 26 + 16);
    }

    // the words, or the time when too much is in view to read
    if (marks.words.length && span <= READABLE) {
      const ends = [-9, -9];
      for (const word of marks.words) {
        if (word.t < a - 1 || word.t > b) continue;
        const now = head !== null && head >= word.t && head < word.end, lit = now || (on && word.t >= on[0] - 0.05 && word.t < on[1]);
        pen.font = `${lit ? 650 : 450} 15px ${getComputedStyle(canvas).fontFamily}`;
        const px = x(word.t), wd = pen.measureText(word.text).width, r = ends[0] < px ? 0 : ends[1] < px ? 1 : ends[0] <= ends[1] ? 0 : 1, at = Math.max(px, ends[r]);
        pen.fillStyle = lit ? ink.ink : ink.dim; pen.fillText(word.text, at, h - 25 + r * 19); ends[r] = at + wd + 5;
      }
    } else if (!live && points.length) {
      const step = [1, 2, 5, 10, 15, 30, 60, 120].find((s) => (s / span) * w > 70) ?? 300;
      pen.font = `450 13px ${getComputedStyle(canvas).fontFamily}`; pen.fillStyle = ink.dim;
      for (let t = Math.ceil(Math.max(0, a) / step) * step; t < b; t += step) if (x(t) < w - 30) pen.fillText(`${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`, x(t) + (t ? -12 : 0), h - 12);
    }
    if (head !== null) {
      pen.fillStyle = live ? ink.stop : ink.ink; pen.fillRect(x(head) - 1, roof - 6, 2, h - foot - roof + 12);
      if (live) { pen.beginPath(); pen.arc(x(head), roof - 6, 5, 0, 7); pen.fill(); }
    }
    if (live || glide) redraw();
  }
  const all = () => { const n = Math.max(3, me.length); return [-n * 0.045, n * 1.045]; };
  const go = (b, ms = 750) => { if (still.matches || !ms) { view = b; glide = null; } else glide = { a: view, b, from: performance.now(), ms }; redraw(); };
  new ResizeObserver(redraw).observe(canvas);
  document.fonts?.ready.then(redraw);

  // Live state: when the voice last stopped, and how long it has gone on without a gap.
  let pitches = [], levels = [], quietFrom = null, talkFrom = null, spoke = false;
  const me = {
    get view() { return view; },
    get length() { return points.at(-1)?.t ?? 0; },
    clear() { points = []; marks = { pauses: [], pins: [], words: [], focus: null }; live = null; head = null; view = [0, LIVE]; glide = null; paint(); redraw(); },
    start() { me.clear(); pitches = []; levels = []; quietFrom = 0; talkFrom = null; spoke = false; live = { t: 0, at: performance.now() }; redraw(); },
    // Called about 16 times a second. Returns { talking, for: seconds in this state, spoke }.
    hear(sound, rate, t) {
      if (!live) return null;
      let sum = 0;
      for (let i = sound.length >> 1; i < sound.length; i++) sum += sound[i] * sound[i];
      const db = 10 * Math.log10(sum / (sound.length >> 1) + 1e-10);
      levels = [...levels, db].slice(-400);
      const loud = share(levels, 0.95), quiet = Math.max(-80, share(levels, 0.1)), line = loud < -55 ? 0 : Math.min(quiet + Math.max(6, (loud - quiet) * 0.3), loud - 14), talking = db >= line;
      const v = talking ? pitchNow(sound, rate) : 0;
      const base = pitches.length ? middle(pitches) : v;
      const fine = v && (pitches.length < 8 || Math.abs(Math.log2(v / base)) < 0.85);
      if (fine) pitches = [...pitches, v].slice(-300);
      points.push({ t: Math.max(0, t - 0.03), v: fine ? limit(12 * Math.log2(v / base), -9, 9) : null, l: talking ? limit((db - loud + 32) / 32, 0.15, 1) : 0 });
      live.t = t; live.at = performance.now();
      if (talking) { spoke = true; if (talkFrom === null || (quietFrom !== null && t - quietFrom >= 0.25)) talkFrom = t; quietFrom = null; } else quietFrom ??= t;
      const gap = quietFrom === null ? 0 : t - quietFrom;
      return { talking: gap < 0.25 && spoke, for: gap >= 0.25 || !spoke ? gap : t - (talkFrom ?? t), spoke, loud, quiet };
    },
    // Recording has ended: the last seconds draw back until the whole recording is in view.
    stop() { live = null; head = null; go(all(), 900); },
    show(next, extra = {}, ms = 0) { points = next; marks = { pauses: [], pins: [], words: [], focus: null, ...extra }; head = null; paint(); go(all(), ms); },
    mark(extra) { marks = { ...marks, ...extra }; redraw(); },
    whole(ms) { go(all(), ms); },
    zoom(from, to) { const pad = Math.max(1.2, (9 - (to - from)) / 2), a = Math.max(-0.3, from - pad); go([a, Math.max(a + 9, to + pad)]); },
    head(t, follow) {
      head = t;
      if (t !== null && follow && !glide) { const w = Math.min(11, Math.max(3, me.length + 0.5)), a = limit(t - w * 0.35, -0.2, Math.max(-0.2, me.length - w + 0.4)); if (Math.abs(view[1] - view[0] - w) > 0.5) go([a, a + w], 350); else view = [a, a + w]; }
      redraw();
    },
    at(clientX) { const r = canvas.getBoundingClientRect(); return view[0] + ((clientX - r.left) / r.width) * (view[1] - view[0]); },
    // A small copy that can be saved: loudness and pitch ten times a second.
    small: () => points.filter((_, i) => i % 5 === 0).map((p) => [p.v === null ? null : Math.round(p.v * 10) / 10, Math.round(p.l * 100) / 100]),
  };
  paint();
  return me;
}
export const fromSmall = (s) => s.map(([v, l], i) => ({ t: i / 10, v, l }));
