// Side views of the mouth for the sounds in Sound contrasts, facing left as phonetics books draw them.
// Every position is a set of points, so a mouth can move from rest into a sound. Simplified, not to medical scale.

/* ---------- Shapes ---------- */
const f = (n) => Math.round(n * 10) / 10;
// A smooth curve through points; closed joins the ends.
function curve(p, closed = false) {
  const at = (i) => (closed ? p[(i + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < p.length - (closed ? 0 : 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (closed ? "Z" : "");
}
const HEAD = "M84 8C74 24 70 34 69 44C60 58 42 70 31 80C26 85 28 92 36 94C44 95 50 95 54 98L58 152C51 157 50 163 53 171C57 184 72 191 92 194C108 197 116 206 118 232H214V8Z";
const SPACE = "M44 91C54 80 60 62 72 52C98 42 140 42 162 54C182 66 188 82 188 104V232H160V188C140 170 100 160 62 150V100C56 98 50 96 44 95Z";
const FOLDS = "M70 62C96 56 122 56 146 66M76 74C98 69 120 69 142 78";
const RAISED = [[128, 90], [146, 84], [166, 74], [186, 73], [190, 80], [186, 88], [168, 91], [150, 98], [130, 99]];
const LOWERED = [[128, 90], [143, 91], [156, 98], [165, 111], [170, 125], [167, 131], [160, 126], [149, 109], [130, 99]];

/* ---------- Positions ---------- */
// tongue: seven points from the tip, back over the top, to the root. up and low: how far each lip moves. jaw: how far the lower teeth drop.
const REST = { tongue: [[73, 133], [86, 124], [104, 119], [126, 119], [147, 128], [159, 148], [161, 176]], up: [0, 0], low: [0, 0], jaw: 3, soft: 1 };
const RIDGE = [[75, 108], [87, 111], [106, 116], [128, 118], [148, 128], [159, 148], [161, 176]];
const TEETH = [[50, 123.5], [68, 121], [92, 117], [120, 116], [146, 128], [159, 148], [161, 176]];
const OUT = [[174, 214], [174, 150], [166, 116], [146, 107]];
const NOSE = [[174, 214], [177, 150], [178, 110], [168, 82], [140, 68], [96, 68], [70, 78], [50, 92], [30, 106]];
const POSE = {
  th: { tongue: TEETH, low: [1, 5], jaw: 6, air: [...OUT, [118, 107], [90, 111], [66, 118], [44, 119], [14, 120]], flow: "steady", mark: [57, 122] },
  t: { tongue: RIDGE, low: [1, 2], jaw: 3, air: [...OUT, [120, 107], [96, 106]], flow: "burst", mark: [77, 108] },
  nTop: { tongue: RIDGE, low: [1, 2], jaw: 3, soft: 0, air: NOSE, flow: "steady", mark: [77, 108] },
  ng: { tongue: [[74, 137], [90, 134], [112, 123], [134, 104], [151, 104], [163, 128], [163, 176]], low: [1, 3], jaw: 5, soft: 0, air: NOSE, flow: "steady", mark: [148, 105] },
  dropped: { tongue: [[74, 127], [86, 121], [104, 117], [126, 118], [147, 128], [159, 148], [161, 176]], low: [1, 1], jaw: 2, air: [...OUT, [118, 107], [92, 111], [80, 116]], flow: "fade" },
  p: { tongue: REST.tongue, up: [0, 2.5], low: [0, -4.5], jaw: 1, air: [...OUT, [118, 108], [90, 113], [66, 121]], flow: "burst", mark: [48, 121] },
  s: { tongue: [[73, 118], [84, 111.5], [102, 112], [126, 117], [147, 128], [159, 148], [161, 176]], up: [2, 0], low: [2, 0], jaw: 0, air: [...OUT, [120, 105], [94, 104], [77, 112], [62, 121], [42, 121], [14, 121]], flow: "steady", mark: [79, 110.5] },
  sh: { tongue: [[83, 121], [92, 110], [108, 104.5], [128, 109], [148, 125], [159, 148], [161, 176]], up: [-7, 0], low: [-7, -1], jaw: 0, air: [...OUT, [126, 103], [100, 101], [80, 113], [62, 121], [42, 121], [10, 121]], flow: "steady", mark: [100, 103] },
  v: { tongue: REST.tongue, up: [1, -2], low: [10, -6], jaw: 3, air: [...OUT, [118, 108], [90, 112], [70, 119], [54, 119], [36, 116], [12, 113]], flow: "steady", mark: [58, 122] },
  w: { tongue: [[78, 137], [92, 131], [112, 118], [134, 107], [151, 108], [162, 130], [163, 176]], up: [-10, 2], low: [-10, -3], jaw: 2, air: [...OUT.slice(0, 2), [170, 114], [150, 102], [126, 103], [96, 113], [66, 121], [40, 122], [8, 122]], flow: "steady", mark: [36, 122] },
  r: { tongue: [[89, 110], [97, 117], [111, 119], [130, 117], [151, 127], [165, 150], [164, 178]], up: [-5, 1], low: [-5, 0], jaw: 3, air: [[176, 214], [176, 150], [166, 114], [146, 107], [118, 107], [88, 105], [72, 118], [46, 122], [10, 122]], flow: "steady", gap: [88, 107] },
  l: { tongue: [[75, 108], [86, 116], [104, 124], [126, 122], [149, 124], [162, 146], [162, 176]], low: [1, 4], jaw: 5, air: [...OUT, [122, 114], [98, 124], [78, 124], [60, 124], [42, 123], [14, 123]], flow: "sides", mark: [77, 108] },
  ih: { tongue: [[74, 134], [88, 121], [106, 112.5], [126, 113], [146, 126], [158, 148], [160, 176]], up: [1, -1], low: [1, 3], jaw: 5, air: [...OUT, [122, 104], [98, 107], [76, 118], [58, 123], [40, 122], [14, 122]], flow: "steady" },
  ee: { tongue: [[74, 131], [87, 113], [104, 103.5], [124, 105.5], [142, 121], [153, 148], [157, 176]], up: [4, -1], low: [4, 1], jaw: 3, air: [[174, 214], [172, 150], [162, 114], [144, 104], [122, 100], [98, 101], [78, 113], [58, 122], [40, 121], [14, 121]], flow: "steady" },
};

/* ---------- What each picture shows ---------- */
// pose, name, voice on, front view of the lips, and what to do
const SOUND = {
  "th-t": [["th", "th", 0, "tongue", "Tongue tip just between the teeth", "Air keeps moving"], ["t", "t", 0, "part", "Tongue tip on the ridge behind the upper teeth", "Air stops, then releases"]],
  "th-d": [["th", "th", 1, "tongue", "Tongue tip just between the teeth", "Sound keeps going"], ["t", "d", 1, "part", "Tongue tip on the ridge behind the upper teeth", "Air stops, then releases"]],
  endings: [["t", "Finished", 0, "part", "Tongue tip reaches the ridge", "The final t is complete"], ["dropped", "Dropped", 0, "part", "Tongue never reaches the ridge", "The final t disappears"]],
  "t-d": [["t", "t", 0, "part", "Tongue tip on the ridge", "Shorter vowel before it"], ["t", "d", 1, "part", "Same place as t", "Longer vowel before it"]],
  "p-b": [["p", "p", 0, "shut", "Both lips closed", "Releases with a burst of air"], ["p", "b", 1, "shut", "Both lips closed, same as p", "Releases with little or no burst"]],
  "s-sh": [["s", "s", 0, "spread", "Tongue close to the ridge, not touching", "A narrow stream of air"], ["sh", "sh", 0, "round", "Tongue slightly farther back, lips rounded", "A wider stream of air"]],
  "v-w": [["v", "v", 1, "bite", "Upper teeth on the lower lip", "Air passes between them"], ["w", "w", 1, "round", "Lips rounded, back of the tongue raised", "Teeth don't touch the lip"]],
  "r-l": [["r", "r", 1, "soft", "Tongue tip raised, touching nothing", "Air passes over the tongue"], ["l", "l", 1, "part", "Tongue tip on the ridge", "Air passes around the sides"]],
  "n-ng": [["nTop", "n", 1, "part", "Tongue tip on the ridge", "Air leaves through the nose"], ["ng", "ng", 1, "part", "Back of the tongue raised, tip down", "Air leaves through the nose"]],
  "i-ee": [["ih", "Short i", 1, "part", "Tongue a little lower, mouth relaxed", "Shorter vowel"], ["ee", "Long e", 1, "spread", "Tongue high and forward, lips spread", "Longer vowel"]],
};
export const MOUTH_IDS = Object.keys(SOUND);
export function mouthInfo(id, side) {
  const [, name, voice, , tongue, air] = SOUND[id][side];
  return { name, voice: Boolean(voice), place: tongue, air };
}

/* ---------- Drawing ---------- */
const pose = (key) => ({ ...REST, ...POSE[key] });
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t);
const between = (a, b, t) => Object.fromEntries(["tongue", "up", "low", "jaw", "soft"].map((k) => [k, mix(a[k], b[k], t)]));

// The parts that move, as path data. Lower lip and teeth ride on the jaw.
function parts(p) {
  const [ux, uy] = p.up, [lx, ly] = p.low;
  const tip = p.tongue[0], next = p.tongue[1], slope = Math.atan2(next[1] - tip[1], next[0] - tip[0]);
  // Underside of the tip, square to the way the tip points
  const under = [[tip[0] - Math.sin(slope) * 7 + 2, tip[1] + Math.cos(slope) * 7], [Math.max(82, tip[0] + 14), Math.min(148, tip[1] + 18)]];
  return {
    tongue: curve([...p.tongue, [150, 200], [112, 186], [88, 160], under[1], under[0]], true),
    soft: curve(mix(LOWERED, RAISED, p.soft), true),
    up: curve([[55, 95], [47 + ux * 0.5, 99 + uy * 0.5], [40 + ux, 109 + uy], [42 + ux, 117 + uy], [49 + ux * 0.9, 118.500 + uy], [56 + ux * 0.4, 113 + uy * 0.5], [61, 100]], true),
    low: curve([[60, 156], [53 + lx * 0.2, 151], [44 + lx * 0.9, 142 + ly * 0.7], [42 + lx, 132 + ly], [46 + lx, 126 + ly], [53 + lx * 0.9, 127 + ly], [59 + lx * 0.3, 138 + ly * 0.4], [66, 154]], true),
    teeth: `M61 ${f(125 + p.jaw)}C64 ${f(123 + p.jaw)} 66 ${f(124 + p.jaw)} 67 ${f(128 + p.jaw)}L73 ${f(147 + p.jaw)}L63 ${f(147 + p.jaw)}Z`,
    floor: `M60 ${f(141 + p.jaw)}C70 ${f(139 + p.jaw)} 80 ${f(142 + p.jaw)} 90 ${f(152 + p.jaw)}C104 172 130 186 160 196V212C120 200 84 184 58 158Z`,
  };
}
const arrow = (a, b, size = 5) => {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), end = (s) => `${f(b[0] - size * Math.cos(t + s))} ${f(b[1] - size * Math.sin(t + s))}`;
  return `M${end(0.65)}L${f(b[0])} ${f(b[1])}L${end(-0.65)}`;
};
function breeze({ air, flow }) {
  const d = curve(air), head = flow === "fade" ? "" : flow === "burst" ? "" : `<path class="a-tip" d="${arrow(air.at(-2), air.at(-1), 7)}"/>`;
  // A stop holds the air at the contact, then lets it go in front of the lips.
  const burst = flow === "burst" ? `<path class="a-tip" d="M27 121H12M28 113L15 106M28 129L15 136"/>` : "";
  return `<path class="a-air${flow === "sides" ? " a-side" : ""}" pathLength="1" d="${d}"/>${head}${burst}`;
}
const voice = (on) => `<g class="a-voice${on ? " a-on" : ""}"><path d="M160 220H${on ? 172 : 168}M188 220H${on ? 176 : 180}"/>${on ? `<path class="a-buzz" d="M152 214q-4 6 0 12M145 211q-6 9 0 18M196 214q4 6 0 12M203 211q6 9 0 18"/>` : ""}</g>`;

/** One side view as an SVG string. side is 0 for the first word of each pair, 1 for the second. */
export function mouth(id, side = 0) {
  const [key, name, on, , place, air] = SOUND[id][side], p = pose(key), d = parts(p), ring = p.mark ?? p.gap;
  return `<svg class="a-mouth" viewBox="0 8 214 224" role="img" aria-label="${name}: ${place}. ${air}. Voice ${on ? "on" : "off"}.">
    <path class="a-skin" d="${HEAD}"/><path class="a-space" d="${SPACE}"/><path class="a-fold" d="${FOLDS}"/>
    <path class="a-tongue" data-p="tongue" d="${d.tongue}"/>
    <path class="a-bone" data-p="floor" d="${d.floor}"/>
    <path class="a-tooth" data-p="teeth" d="${d.teeth}"/>
    <path class="a-lip" data-p="low" d="${d.low}"/>
    <path class="a-tooth" d="M58 99H70C70 108 65 117 60 121C57 122 56 119 56 116Z"/>
    <path class="a-bone" d="M54 88C78 84 104 86 130 90V99C116 95 104 96 94 100C86 104 82 109 75 108C70 107 69 103 60 102C56 98 53 92 54 88Z"/>
    <path class="a-bone" data-p="soft" d="${d.soft}"/>
    <path class="a-lip" data-p="up" d="${d.up}"/>
    <g class="a-after">${breeze(p)}${ring ? `<circle class="${p.mark ? "a-mark" : "a-mark a-gap"}" cx="${ring[0]}" cy="${ring[1]}" r="9"/>` : ""}${voice(on)}</g></svg>`;
}

// What a mirror shows. Teeth, lips and, for th, the tongue tip.
const FRONT = {
  part: ["M12 32C24 20 36 16 42 19Q48 22 54 19C60 16 72 20 84 32C72 46 60 51 48 51S24 46 12 32Z", "M21 32C34 27 62 27 75 32C62 39 34 39 21 32Z", "M27 30.500C38 27.500 58 27.500 69 30.500V32H27Z"],
  spread: ["M5 31C20 21 36 18 42 20Q48 22 54 20C60 18 76 21 91 31C76 43 62 47 48 47S20 43 5 31Z", "M13 31C32 26 64 26 83 31C64 38 32 38 13 31Z", "M18 30.500C34 27 62 27 78 30.500V33.500C62 36 34 36 18 33.500Z"],
  round: ["M26 32C28 18 38 13 43 15Q48 17 53 15C58 13 68 18 70 32C68 46 58 52 48 52S28 46 26 32Z", "M39 32C39 27 43 25 48 25S57 27 57 32S53 39 48 39S39 37 39 32Z", ""],
  soft: ["M19 32C26 19 37 15 43 17Q48 19 53 17C59 15 70 19 77 32C68 46 58 51 48 51S28 46 19 32Z", "M31 32C36 27 60 27 65 32C60 38 36 38 31 32Z", "M35 30C42 27.800 54 27.800 61 30V31H35Z"],
  shut: ["M12 32C24 21 36 17 42 20Q48 22 54 20C60 17 72 21 84 32C72 44 60 48 48 48S24 44 12 32Z", "", ""],
  tongue: ["M12 31C24 18 36 14 42 17Q48 20 54 17C60 14 72 18 84 31C72 48 60 54 48 54S24 48 12 31Z", "M20 31C34 24 62 24 76 31C62 42 34 42 20 31Z", "M26 29C38 25 58 25 70 29V31.500H26Z"],
  bite: ["M12 30C24 17 36 13 42 16Q48 19 54 16C60 13 72 17 84 30C74 44 60 48 48 48S22 44 12 30Z", "M20 30C34 23 62 23 76 30C62 36 34 36 20 30Z", "M27 28C38 24 58 24 69 28L67 35H29Z"],
};
/** The lips from the front, as an SVG string. */
export function lips(id, side = 0) {
  const kind = SOUND[id][side][3], [outer, inner, teeth] = FRONT[kind];
  return `<svg class="a-lips" viewBox="0 8 96 50" aria-hidden="true"><path class="a-lip" d="${outer}"/>${inner ? `<path class="a-dark" d="${inner}"/>` : `<path class="a-seam" d="M12 32C28 30 40 34 48 32.500S70 30 84 32"/>`}${teeth ? `<path class="a-tooth" d="${teeth}"/><path class="a-split" d="M48 ${kind === "bite" ? "25.500V35" : "28V31"}"/>` : ""}${kind === "tongue" ? `<path class="a-tongue" d="M32 33C38 30.500 58 30.500 64 33C62 40 56 42 48 42S34 40 32 33Z"/>` : ""}</svg>`;
}

/** Both sounds side by side with captions, as an HTML string. Call wake() on the parent once it is on the page. */
export function mouthPair(id) {
  return `<div class="a-pair">${[0, 1].map((side) => {
    const m = mouthInfo(id, side);
    return `<figure class="a-figure" data-mouth="${id}" data-side="${side}">${mouth(id, side)}<figcaption><div class="a-head"><b>${m.name}</b>${lips(id, side)}</div><p>${m.place}</p><p>${m.air}</p><p class="a-state">${m.voice ? "Voice on" : "Voice off"}</p><button type="button" class="quiet a-replay" hidden>Show movement</button></figcaption></figure>`;
  }).join("")}</div>`;
}

/** Moves a drawn mouth from rest into its sound, once. */
export function moveMouth(svg, id, side, ms = 900) {
  const from = REST, to = pose(SOUND[id][side][0]), nodes = [...svg.querySelectorAll("[data-p]")];
  const put = (t) => { const d = parts(between(from, to, t)); for (const n of nodes) n.setAttribute("d", d[n.dataset.p]); };
  const run = (svg.moving = Symbol()), start = performance.now();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return put(1);
  svg.classList.add("a-moving");
  const end = () => { put(1); svg.classList.remove("a-moving"); };
  const frame = (now) => {
    if (svg.moving !== run) return;
    const t = Math.min(1, Math.max(0, now - start) / ms);
    if (t === 1 || !svg.isConnected || document.querySelector(".rec.live")) return end();
    put(1 - (1 - t) ** 3);
    requestAnimationFrame(frame);
  };
  put(0);
  requestAnimationFrame(frame);
}
/** Turns on the Show movement buttons inside root. Without it, every picture is complete and still. */
export function wake(root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const fig of root.querySelectorAll("[data-mouth]")) {
    const b = fig.querySelector(".a-replay");
    b.hidden = false;
    b.onclick = () => moveMouth(fig.querySelector(".a-mouth"), fig.dataset.mouth, Number(fig.dataset.side));
  }
}
