// Progress and finishing moments. Every piece is drawn complete first and only then animated,
// so nothing is missing when motion is reduced, blocked, or stopped by a recording.
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || !!document.querySelector(".rec.live");
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const html = (text) => { const t = document.createElement("template"); t.innerHTML = text.trim(); return t.content.firstChild; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => 1 - (1 - t) ** 3;
const smooth = (t) => t * t * (3 - 2 * t);
const part = (t, from, to) => clamp((t - from) / (to - from));

// Draws the end state now, then plays 0 to 1 once the element is on the page. Returns a function that skips to the end.
function play(node, ms, draw) {
  draw(1);
  let over = still(), start = 0, waited = 0, guard = 0;
  const end = () => { if (over) return; over = true; clearTimeout(guard); draw(1); };
  const frame = (now) => {
    if (over) return;
    if (!node.isConnected) { if (start || ++waited > 120) over = true; else requestAnimationFrame(frame); if (over) clearTimeout(guard); return; }
    if (still()) return end();
    if (!start) { start = now; guard = setTimeout(end, ms + 400); }
    const t = (now - start) / ms;
    if (t >= 1) return end();
    draw(Math.max(0, t));
    requestAnimationFrame(frame);
  };
  if (!over) requestAnimationFrame(frame);
  return end;
}

const TICK = `<svg class="mo-tick" viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="M5.500 12.750 10 17.250 18.750 7.250"/></svg>`;

/* ---------- Today's path: one stop per exercise ---------- */
// items: [{ id, name, icon? }]. done: ids. next: id. set({ done, next }) updates it and draws the newly finished stretch.
export function sessionPath(items, { done = [], next } = {}) {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  const list = el("ol"), root = el("nav", { className: "mo-path" }, svg, list);
  root.setAttribute("aria-label", "Today's exercises");
  let state = { done: new Set(done), next }, stop = () => {};

  const stops = items.map((x, i) => {
    const mark = el("span", { className: "mo-stop" }), name = el("span", { className: "mo-name", textContent: x.name }), note = el("span", { className: "mo-note" });
    const a = el("a", { href: `#${x.id}` }, mark, el("span", { className: "mo-label" }, name, note));
    a.dataset.drill = x.id;
    list.append(el("li", {}, a));
    return { x, i, a, mark, note };
  });
  const paint = () => {
    for (const { x, i, a, mark, note } of stops) {
      const is = state.done.has(x.id) ? "done" : x.id === state.next ? "next" : "ahead";
      if (a.dataset.state === is) continue;
      a.dataset.state = is;
      mark.replaceChildren(is === "done" ? html(TICK) : x.icon ?? String(i + 1));
      note.textContent = is === "done" ? "Done" : is === "next" ? "Next" : "";
    }
  };

  // The line is measured from the stops, so it follows them in a row or a column.
  const layout = () => {
    const box = root.getBoundingClientRect();
    if (!box.width) return;
    const at = stops.map(({ mark }) => { const r = mark.getBoundingClientRect(); return [r.left - box.left + r.width / 2, r.top - box.top + r.height / 2]; });
    const down = at.length > 1 && at[1][1] - at[0][1] > Math.abs(at[1][0] - at[0][0]);
    svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    const legs = at.slice(1).map(([x, y], i) => {
      const [a, b] = at[i], m = down ? (b + y) / 2 : (a + x) / 2;
      return down ? `M${a} ${b}C${a} ${m} ${x} ${m} ${x} ${y}` : `M${a} ${b}C${m} ${b} ${m} ${y} ${x} ${y}`;
    });
    svg.innerHTML = legs.map((d) => `<path class="under" d="${d}"/>`).join("") + legs.map((d, i) => `<path class="over" pathLength="1" d="${d}" data-drill="${items[i].id}"/>`).join("");
    fill(() => 1);
  };
  // f(i) says how much of leg i is drawn, if its exercise is done.
  const fill = (f) => svg.querySelectorAll(".over").forEach((leg, i) => {
    const v = state.done.has(items[i].id) ? f(i) : 0;
    leg.style.strokeDashoffset = 1 - v;
    leg.style.opacity = v ? 1 : 0;
  });
  const draw = (fresh) => {
    stop();
    const legs = items.map((x, i) => i).filter((i) => fresh.has(items[i].id));
    stop = legs.length ? play(root, 300 + 220 * legs.length, (t) => fill((i) => {
      const n = legs.indexOf(i);
      return n < 0 ? 1 : ease(part(t, n / (legs.length + 1), (n + 2) / (legs.length + 1)));
    })) : () => {};
  };
  new ResizeObserver(layout).observe(root);
  paint();
  // The first measurement happens before the first paint, so the line is ready when the drawing starts.
  requestAnimationFrame(() => { layout(); draw(state.done); });

  root.set = ({ done = [...state.done], next = state.next } = {}) => {
    const fresh = new Set(done.filter((id) => !state.done.has(id)));
    state = { done: new Set(done), next };
    paint();
    fill(() => 1);
    for (const s of stops) if (fresh.has(s.x.id) && !still()) { s.a.classList.remove("just"); void s.a.offsetWidth; s.a.classList.add("just"); }
    draw(fresh);
  };
  return root;
}

/* ---------- End of a session: a voice wave closes into a ring ---------- */
export function finish({ done, total, minutes }) {
  const W = 560, CX = 280, CY = 104, R = 74, N = 220, share = total ? clamp(done / total) : 0;
  const root = html(`<figure class="mo-finish"><svg viewBox="0 0 ${W} 208" aria-hidden="true">
    <circle class="disc" cx="${CX}" cy="${CY}" r="${R - 14}"/><circle class="under" cx="${CX}" cy="${CY}" r="${R}"/>
    <path class="rest" d=""/><path class="voice"/><circle class="tip" r="6"/>
    <text class="count" x="${CX}" y="${CY + 19}"></text></svg><figcaption><strong></strong><span></span></figcaption></figure>`);
  const get = (s) => root.querySelector(s), voice = get(".voice"), tip = get(".tip"), rest = get(".rest"), caption = get("figcaption");
  get(".count").textContent = done;
  get("strong").textContent = done >= total && total ? `All ${total} exercises complete` : `${done} of ${total} exercises complete`;
  get("span").textContent = minutes == null ? "" : `${Math.round(minutes)} minute${Math.round(minutes) === 1 ? "" : "s"} of practice`;

  // A line of fixed curvature: flat at bend 0, an arc of the full ring at bend 1. The wave rides on it and settles.
  const line = (bend, amp, shift, grown) => {
    const turn = 2 * Math.PI * share * bend, long = 480 + (2 * Math.PI * R * share - 480) * bend, step = long / N, pts = [];
    const lean = 0.5 * (1 - smooth(part(bend, 0.45, 1))); // both ends curl down together, then the ring turns to start at the top
    let x = 0, y = 0, sx = 0, sy = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = turn * (t - lean);
      pts.push([x, y, a, t]); sx += x; sy += y;
      const mid = a + turn / N / 2;
      x += Math.cos(mid) * step; y += Math.sin(mid) * step;
    }
    // Final arc starts at the top of the ring, so its first point sits at (CX, CY - R).
    let ex = 0, ey = 0;
    for (let i = 0; i <= N; i++) { const a = 2 * Math.PI * share * (i / N); ex += Math.sin(a) * R; ey += -Math.cos(a) * R; }
    const ox = CX + (ex / (N + 1)) * bend - sx / (N + 1), oy = CY + (ey / (N + 1)) * bend - sy / (N + 1);
    return pts.slice(0, Math.max(2, Math.ceil((N + 1) * grown))).map(([px, py, a, t]) => {
      const v = amp * Math.sin(Math.PI * t) ** 1.4 * (0.62 + 0.38 * Math.cos((t - 0.5) * 22)) * Math.sin(t * 70 - shift);
      return [px + ox - Math.sin(a) * v, py + oy + Math.cos(a) * v];
    });
  };
  const draw = (t) => {
    const grown = ease(part(t, 0, 0.26)), bend = smooth(part(t, 0.28, 0.72)), amp = 52 * (1 - smooth(part(t, 0.22, 0.66)));
    const pts = share ? line(bend, amp, t * 22, grown) : [];
    voice.setAttribute("d", pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + (bend === 1 && share === 1 ? "Z" : ""));
    const last = pts.at(-1);
    tip.style.opacity = last ? 1 - part(t, 0.72, 0.84) * (share === 1 ? 1 : 0) : 0;
    if (last) { tip.setAttribute("cx", last[0]); tip.setAttribute("cy", last[1]); }
    const calm = ease(part(t, 0.7, 0.95)), out = 150 * calm;
    get(".under").style.opacity = part(t, 0.6, 0.76);
    get(".disc").style.transform = `scale(${0.6 + 0.4 * calm})`;
    get(".disc").style.opacity = calm;
    get(".count").style.opacity = part(t, 0.7, 0.86);
    rest.setAttribute("d", out ? `M${CX - R - 24} ${CY}h${-out}M${CX + R + 24} ${CY}h${out}` : "");
    caption.style.opacity = part(t, 0.78, 1);
    caption.style.transform = `translateY(${(1 - ease(part(t, 0.78, 1))) * 8}px)`;
  };
  let stop = play(root, 1900, draw);
  root.replay = () => { stop(); stop = play(root, 1900, draw); };
  root.skip = () => stop();
  return root;
}

/* ---------- Scores: yours first, then Claude's, on the same scale ---------- */
export function scoreReveal(mine, claude, { cap = 8.4 } = {}) {
  const has = (v) => typeof v === "number" && Number.isFinite(v), x = (v) => ((clamp(v, 1, 10) - 1) / 9) * 100;
  const mark = (cls, name) => `<div class="mark ${cls}"><span>${name} <b></b></span><i></i></div>`;
  const root = html(`<div class="mo-score" role="img"><div class="scale">${has(mine) ? mark("mine", "You") : ""}<div class="rail"><u></u><s></s></div>${has(claude) ? mark("claude", "Claude") : ""}</div>
    <div class="ends"><span>1</span><span class="cap">App maximum ${cap}</span><span>10</span></div></div>`);
  root.setAttribute("aria-label", [has(mine) && `Your score: ${mine.toFixed(1)}`, has(claude) && `Claude's score: ${claude.toFixed(1)}`, `The app gives at most ${cap} out of 10`].filter(Boolean).join(". "));
  root.querySelector(".rail u").style.left = `${x(cap)}%`;
  root.querySelector(".cap").style.left = `${x(cap)}%`;
  const gap = root.querySelector(".rail s");
  const put = (cls, v, t) => {
    const m = root.querySelector(`.${cls}`), now = 1 + (v - 1) * t;
    m.style.left = `${x(now)}%`;
    m.style.setProperty("--lean", `${-x(now)}%`); // keeps the label inside the scale at both ends
    m.querySelector("b").textContent = now.toFixed(1);
  };
  const draw = (t) => {
    const a = ease(part(t, 0, 0.45)), b = ease(part(t, 0.42, 0.92));
    if (has(mine)) put("mine", mine, a);
    if (has(claude)) { put("claude", claude, b); root.querySelector(".claude").style.opacity = part(t, 0.38, 0.46); }
    if (has(mine) && has(claude)) {
      const show = ease(part(t, 0.86, 1)), lo = Math.min(x(mine), x(claude)), hi = Math.max(x(mine), x(claude));
      gap.style.cssText = `left:${lo}%;width:${hi - lo}%;opacity:${show}`;
    }
  };
  let stop = play(root, 1700, draw);
  root.replay = () => { stop(); stop = play(root, 1700, draw); };
  root.skip = () => stop();
  return root;
}

/* ---------- One slow breath before recording ---------- */
// finished resolves with "done" or "skipped", or "still" straight away when motion is off. It never starts a recording itself.
export function breath({ inhale = 3500, exhale = 4500 } = {}) {
  const word = el("p", { textContent: "Take one slow breath" }), skip = el("button", { type: "button", className: "quiet", textContent: "Skip" });
  word.setAttribute("role", "status");
  const root = el("div", { className: "mo-breath" }, html(`<div class="air" aria-hidden="true"><i></i><i></i><i></i></div>`), word, skip);
  root.style.setProperty("--in", `${inhale}ms`);
  root.style.setProperty("--out", `${exhale}ms`);
  let resolve, timers = [], seen = false;
  root.finished = new Promise((r) => (resolve = r));
  const end = (how) => {
    timers.forEach(clearTimeout); clearInterval(watch);
    root.classList.remove("in", "out"); root.classList.add("ready");
    word.textContent = how === "still" ? "Take one slow breath, then begin" : "Ready";
    skip.hidden = true;
    resolve(how);
  };
  const watch = setInterval(() => {
    if (root.isConnected && !seen) {
      seen = true;
      if (still()) return end("still");
      root.classList.add("in"); word.textContent = "Breathe in";
      timers = [setTimeout(() => { root.classList.replace("in", "out"); word.textContent = "Breathe out"; }, inhale), setTimeout(() => end("done"), inhale + exhale)];
    } else if (seen && (!root.isConnected || still())) end("skipped");
  }, 100);
  setTimeout(() => { if (!seen) end("skipped"); }, 5000); // never put on the page
  root.skip = () => end("skipped");
  skip.onclick = root.skip;
  if (still()) end("still");
  return root;
}

/* ---------- Moving up a level ---------- */
export function levelUp(from, to, { max = 5, name = "Level" } = {}) {
  const top = Math.max(max, to), H = 72, w = 26, gap = 10, W = top * (w + gap) - gap;
  const bars = Array.from({ length: top }, (_, i) => { const h = 20 + ((H - 20) * i) / Math.max(1, top - 1); return `<rect class="${i < to ? "have" : ""} ${i >= from && i < to ? "fresh" : ""}" style="--n:${i - from}" x="${i * (w + gap)}" y="${H - h}" width="${w}" height="${h}" rx="5"/>`; }).join("");
  const root = html(`<div class="mo-level"><svg viewBox="-4 -14 ${W + 8} ${H + 18}" aria-hidden="true"><g class="base">${bars.replaceAll(/class="[^"]*"/g, "")}</g>${bars}<circle class="spot" cx="${(to - 1) * (w + gap) + w / 2}" cy="${H - (20 + ((H - 20) * (to - 1)) / Math.max(1, top - 1)) - 9}" r="4"/></svg><p><strong></strong><span></span></p></div>`);
  root.querySelector("strong").textContent = `${name} ${to}`;
  root.querySelector("span").textContent = `Up from ${name.toLowerCase()} ${from}`;
  if (still()) root.classList.add("still");
  return root;
}

/* ---------- Small signs ---------- */
// Adds a tick that draws itself inside a button or heading. clear() takes it away.
export function stepDone(node) {
  node.querySelector(":scope > .mo-tick")?.remove();
  const tick = html(TICK);
  tick.classList.add("draw");
  tick.clear = () => tick.remove();
  node.append(tick);
  return tick;
}
// Counts up to n.
export function countTo(node, n, { ms = 700, digits = 0, from = 0 } = {}) {
  const stop = play(node, ms, (t) => { node.textContent = (from + (n - from) * ease(t)).toFixed(digits); });
  return Object.assign(node, { skip: stop });
}
