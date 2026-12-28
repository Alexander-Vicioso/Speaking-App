// Line drawings, one per exercise, in the exercise's own color. Lines with class "ink" draw themselves once.
const line = (d, more = "") => `<path class="ink ${more}" pathLength="1" d="${d}"/>`;
const ART = {
  clarity: `<path class="tint" d="M50 72C70 48 92 44 106 55C120 44 142 48 162 72C142 102 124 108 106 108S70 102 50 72Z"/><path class="solid" d="M68 73C86 67 96 71 106 73C116 71 126 67 144 73C130 88 118 92 106 92S82 88 68 73Z"/>${line("M178 56A26 26 0 0 1 178 90")}${line("M194 44A44 44 0 0 1 194 102")}${line("M210 32A62 62 0 0 1 210 114")}`,
  words: `<path class="tint" d="M120 38C98 26 66 26 40 34V110C66 102 98 102 120 114C142 102 174 102 200 110V34C174 26 142 26 120 38Z"/>${line("M120 38V114")}<text x="78" y="84">Aa</text>${line("M140 58C154 53 168 52 182 53")}${line("M140 74C154 69 168 68 182 69")}${line("M140 90C150 86 158 85 166 85")}`,
  stretch: `<rect class="tint" x="98" y="22" width="44" height="16" rx="8"/><rect class="tint" x="70" y="50" width="100" height="16" rx="8"/><rect class="tint" x="36" y="78" width="168" height="16" rx="8"/><rect class="solid" x="98" y="106" width="44" height="16" rx="8"/>`,
  organize: `<path class="solid" d="M120 18L198 50H42Z"/><rect class="tint" x="60" y="58" width="22" height="48"/><rect class="tint" x="109" y="58" width="22" height="48"/><rect class="tint" x="158" y="58" width="22" height="48"/>${line("M46 114H194")}${line("M36 124H204")}`,
  real: `<path class="tint" d="M40 24H130Q142 24 142 36V66Q142 78 130 78H78L58 96V78H40Q28 78 28 66V36Q28 24 40 24Z"/><path class="solid" d="M116 58H196Q208 58 208 70V96Q208 108 196 108H186V124L168 108H116Q104 108 104 96V70Q104 58 116 58Z"/>${line("M44 42H124")}${line("M44 56H92")}`,
  talk: `<rect class="solid" x="38" y="22" width="34" height="56" rx="17"/>${line("M26 58A29 29 0 0 0 84 58")}${line("M55 88V114M38 114H72")}<rect class="tint" x="104" y="34" width="108" height="16" rx="8"/><rect class="tint" x="104" y="62" width="84" height="16" rx="8"/><rect class="tint" x="104" y="90" width="58" height="16" rx="8"/>`,
  again: `<circle class="tint" cx="78" cy="70" r="52"/>${line("M52 74C40 54 72 36 88 54S56 98 48 78S90 44 106 68S70 106 62 90S104 62 116 80S98 102 90 90S112 70 140 70H200", "bold")}<circle class="solid" cx="210" cy="70" r="8"/>`,
  strong: `<path class="solid" d="M46 78C46 48 60 34 82 30V44C72 48 68 54 68 62H82V92H46ZM96 78C96 48 110 34 132 30V44C122 48 118 54 118 62H132V92H96Z"/><rect class="tint" x="150" y="36" width="34" height="12" rx="6"/><rect class="tint" x="150" y="58" width="48" height="12" rx="6"/><rect class="tint" x="150" y="80" width="66" height="12" rx="6"/>${line("M46 112H216")}`,
};
const HEAD = "M92 300C102 256 86 232 70 202C44 150 54 78 112 48C170 20 236 36 258 88C264 104 262 116 268 128L292 164C296 171 291 177 281 178C281 183 285 187 281 192L274 195C281 199 283 205 277 210C278 226 270 238 250 238C228 238 216 244 214 300Z";
const TANGLE = "M118 128C96 92 150 62 174 96S118 164 108 128S178 68 204 112S140 176 128 146S194 98 216 128S176 176 160 152S198 134 222 152S250 188 276 195";
const WAVE = "C296 199 300 178 312 178S328 212 340 212S358 172 372 172S392 214 408 214S432 176 450 176S478 210 498 210S530 182 552 182S590 195 640 195";
const svg = (box, inner, name) => { const s = document.createElement("template"); s.innerHTML = `<svg class="art ${name}" viewBox="${box}" aria-hidden="true">${inner}</svg>`; return s.content.firstChild; };

export const art = (id) => svg("20 10 210 122", ART[id], id);
// A crowded thought enters as a knot and leaves as a clear line.
export const hero = () => svg("40 24 610 276", `<path class="head" d="${HEAD}"/>${line(TANGLE + WAVE, "bold")}`, "hero");
