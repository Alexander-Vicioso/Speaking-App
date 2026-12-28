// How each technique works, drawn as a shape. Color comes from the exercise's --accent.
// t14, t30, t55 and full are strengths of the accent; ink is a detail line that draws itself once.
const bar = (x, y, w, c, h = 12) => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(h / 2, w / 2, 6)}"/>`;
const ink = (d, c = "") => `<path class="ink ${c}" pathLength="1" d="${d}"/>`;
const say = (x, y, t, c = "") => `<text class="${c}" x="${x}" y="${y}">${t}</text>`;
const many = (list, f) => list.map(f).join("");

const DIAGRAMS = {
  // Articulation. A line of words, one of them unclear, practiced larger underneath
  reading: `${bar(18, 14, 34, "t30")}${bar(58, 14, 22, "t30")}${bar(86, 14, 40, "t55")}${bar(132, 14, 28, "t30")}${bar(166, 14, 16, "t30")}
    ${ink("M86 34q5-5 10 0t10 0t10 0t10 0", "warm")}<path class="t14" d="M86 42H126L166 62H46Z"/>${bar(46, 62, 120, "full", 32)}${ink("M64 78H148", "on")}`,
  // One sound flows without stopping, the other is held back and released
  sounds: `<rect class="t14" x="12" y="14" width="82" height="82" rx="10"/><rect class="t14" x="106" y="14" width="82" height="82" rx="10"/>
    ${ink("M24 55c4-16 8-16 12 0s8 16 12 0s8-16 12 0s8 16 12 0s6-12 10 0", "color")}${ink("M118 55H140")}
    ${many([[146, 30], [153, 21], [160, 13], [167, 7], [174, 3]], ([x, h]) => `<rect class="full" x="${x - 2}" y="${55 - h}" width="4" height="${2 * h}" rx="2"/>`)}`,
  // Key words stand tall, the rest stay low, and the voice rises over them
  stress: `${many([[16, 14, 0], [34, 18, 0], [56, 48, 1], [86, 16, 0], [104, 14, 0], [122, 58, 1], [152, 18, 0], [170, 14, 0]], ([x, h, k]) => bar(x, 94 - h, k ? 24 : 14, k ? "full" : "t30", h))}
    ${ink("M16 70C40 72 48 34 68 34S96 68 108 66S118 22 134 22S160 66 184 70")}<path class="rule" d="M12 99H188"/>`,
  // Words joined into ideas, with a planned pause between them
  phrasing: `${many([[14, 3], [80, 2], [134, 3]], ([x, n]) => many([...Array(n).keys()], (i) => bar(x + i * 18, 56, 14, "t55", 22)))}
    ${ink("M16 46Q39 22 62 46")}${ink("M82 46Q96 28 110 46")}${ink("M136 46Q159 22 182 46")}
    ${many([72, 122], (x) => `<rect class="spot" x="${x - 1.500}" y="48" width="3" height="38" rx="1.500"/>`)}<path class="rule" d="M14 94H186"/>`,
  // The same words spaced slowly, quickly, then at the target
  rate: `${many([[14, 24, 8, "t30", 14], [43, 13, 8, "t30", 14], [72, 18.500, 8, "full", 24]], ([y, gap, n, c, h]) => many([...Array(n).keys()], (i) => `<rect class="${c}" x="${14 + i * gap}" y="${y}" width="7" height="${h}" rx="3.500"/>`))}
    ${ink("M158 72V96")}`,

  // One solid statement, nothing around it
  claim: `${bar(20, 34, 160, "full", 34)}${ink("M38 51H128", "on")}${ink("M20 84H180")}`,
  // The objection is allowed in first, then the larger answer frames it
  concede: `<path class="t14" d="M98 8H176A12 12 0 0 1 188 20V90A12 12 0 0 1 176 102H98A12 12 0 0 1 86 90V20A12 12 0 0 1 98 8Z"/>${bar(12, 38, 56, "t55", 34)}${ink("M22 55H56", "on")}${ink("M74 55H96M90 49L96 55L90 61")}${bar(106, 24, 70, "full", 62)}${ink("M118 46H164M118 64H148", "on")}`,
  // Two overlapping ideas, pulled apart
  distinction: `<circle class="t30" cx="38" cy="55" r="22"/><circle class="t55" cx="56" cy="55" r="22"/>${ink("M86 55H104M98 49L104 55L98 61")}<circle class="t30" cx="130" cy="55" r="17"/><circle class="full" cx="180" cy="55" r="17"/>${ink("M155 28V82")}`,

  three: `${bar(24, 14, 62, "t30", 22)}${bar(24, 44, 98, "t55", 22)}${bar(24, 74, 152, "full", 22)}${ink("M96 25H108")}${ink("M132 55H144")}`,
  contrast: `<path class="t30" d="M92 20H32A12 12 0 0 0 20 32V78A12 12 0 0 0 32 90H92Z"/><path class="full" d="M108 20H168A12 12 0 0 1 180 32V78A12 12 0 0 1 168 90H108Z"/>
    ${ink("M100 10V100")}${ink("M36 44H76M36 60H62")}${ink("M124 44H164M138 60H164", "on")}`,
  opening: `${many([[14, 70], [44, 102], [74, 86]], ([y, w]) => bar(18, y, 52, "full", 22) + bar(76, y, w, "t30", 22))}${ink("M10 14V96")}`,
  ending: `${many([[14, 86], [44, 58], [74, 102]], ([y, w]) => bar(130, y, 52, "full", 22) + bar(124 - w, y, w, "t30", 22))}${ink("M190 14V96")}`,
  chain: `${many([[12, 12], [62, 43], [112, 74]], ([x, y]) => bar(x, y, 76, "t30", 24))}<rect class="full" x="62" y="12" width="26" height="55" rx="6"/><rect class="full" x="112" y="43" width="26" height="55" rx="6"/>
    ${ink("M106 24H124V34M119 30L124 35L129 30")}${ink("M156 55H174V65M169 61L174 66L179 61")}`,
  reversal: `${ink("M60 38L140 72")}${ink("M140 38L60 72")}<rect class="full" x="18" y="12" width="68" height="26" rx="7"/><circle class="t55" cx="140" cy="25" r="15"/><circle class="t55" cx="60" cy="85" r="15"/><rect class="full" x="114" y="72" width="68" height="26" rx="7"/>`,

  // An abstract block becomes something you can see
  image: `${bar(12, 34, 58, "t30", 42)}${ink("M24 49H58M24 61H46")}${ink("M78 55H98M92 49L98 55L92 61")}<rect class="t14" x="108" y="12" width="80" height="86" rx="10"/><circle class="spot" cx="166" cy="34" r="8"/><path class="t55" d="M108 80L134 44L160 80V98H118A10 10 0 0 1 108 88Z"/><path class="full" d="M130 98L162 58L188 86V88A10 10 0 0 1 178 98Z"/>`,
  // A question, a silence, then a short firm answer
  question: `<path class="t30" d="M24 12H96A10 10 0 0 1 106 22V56A10 10 0 0 1 96 66H48L34 80V66H24A10 10 0 0 1 14 56V22A10 10 0 0 1 24 12Z"/>${ink("M51 31C51 20 69 20 69 31C69 39 60 38 60 46")}${ink("M60 54V56")}
    ${many([118, 126, 134], (x) => `<circle class="spot" cx="${x}" cy="84" r="1.800"/>`)}${bar(144, 70, 44, "full", 28)}${ink("M156 84H176", "on")}`,
  // The point arrives, meets the answer and is sent back
  refute: `${ink("M14 34H116C140 34 140 76 116 76H22M32 66L22 76L32 86")}<circle class="open" cx="14" cy="34" r="6"/><rect class="full" x="146" y="14" width="30" height="82" rx="8"/>`,
  // One label crossed out, a better one put in its place
  redefine: `${bar(24, 12, 112, "t30", 34)}${ink("M40 29H92")}${ink("M16 40L144 18", "warm")}${ink("M36 58V79H52M46 73L52 79L46 85")}${bar(64, 62, 116, "full", 34)}${ink("M82 79H146", "on")}`,
  // One long sentence, then a very short one
  "short-after-long": `${bar(12, 26, 176, "t30", 26)}${ink("M26 39H172")}${bar(12, 64, 36, "full", 26)}${ink("M58 77H68")}`,

  structure4: `${bar(20, 6, 160, "full", 22)}${bar(38, 32, 124, "t30", 20)}${bar(38, 56, 124, "t30", 20)}${bar(20, 80, 160, "full", 22)}
    ${say(100, 21.500, "Point", "on")}${say(100, 46.300, "Reason")}${say(100, 70.300, "Example")}${say(100, 95.500, "Point", "on")}${ink("M9 17V91")}`,
  story: `<path class="t14" d="M20 34C52 34 64 78 94 78S140 26 180 24V92H20Z"/>${ink("M20 34C52 34 64 78 94 78S140 26 180 24", "color")}
    <circle class="open" cx="20" cy="34" r="6"/><circle class="spot" cx="94" cy="78" r="6"/><circle class="full" cx="180" cy="24" r="7"/>
    ${say(14, 20, "Start", "left")}${say(94, 65, "Turn")}${say(187, 45, "End", "right")}`,
};
export const DIAGRAM_IDS = Object.keys(DIAGRAMS);

// Decorative by default. Pass a label when the drawing is the only place its meaning appears.
export function diagram(id, label = "") {
  const t = document.createElement("template");
  t.innerHTML = `<svg class="diagram" viewBox="0 0 200 110">${DIAGRAMS[id] ?? ""}</svg>`;
  const svg = t.content.firstChild;
  if (label) { svg.setAttribute("role", "img"); svg.setAttribute("aria-label", label); }
  else svg.setAttribute("aria-hidden", "true");
  return svg;
}
