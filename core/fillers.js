// Finds filler words in a transcript: um and uh, "like" when it does no work, and "you know" when nobody is being asked.
// "Like" as a verb ("I like it"), a comparison ("feels like home") or reported speech ("she was like, no") is left alone.
// These are rules of thumb, so wherever the count matters the speaker can overrule them.
const set = (words) => new Set(words.split(" "));
const AUX = set("do does did don't doesn't didn't would wouldn't i'd you'd we'd they'd he'd she'd might may will won't");
const LIKER = set("i you we they people who men women everyone everybody nobody really actually also still always never probably both to");
const NOT_OBJECT = set("i i'm i've you you're we we're they they're he he's she she's it's there there's really just literally was were went is are can can't don't didn't got gotta super very so okay oh yeah no um uh like into at in on for because if even obviously");
const SEEM = /^(feel|look|sound|seem|act|smell|taste)(s|ed|ing)?$|^felt$/;
const PERSON_BE = set("i'm he's she's we're they're you're was were am are be being been");
const IT_BE = set("it's that's is there's");
const PRONOUN = set("that this these those me him her them us mine yours");
const JOINER = set("and but so because or uh um the a then well yeah");
const THING = set("something anything nothing someone somebody anyone stuff things people person guys more much exactly just not");
const PICTURE = set("a an the my your his her their our being when if watching having going");
const STRESSER = set("really just so very super literally kinda kind not all even");
const OBJECT = set("it the a an my your his their our to how when what some everything about");
const AMOUNT = set("lot little few hundred thousand million billion couple bunch dozen half minute second week month year whole really very"), IT_WORD = set("it that this there what");
const bare = (w = "") => w.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}']/gu, "");
const stops = (w) => w === undefined || /[,.?!;:…–—-]["”’)]*$/.test(w), closes = (w) => w === undefined || /[.?!]["”’)]*$/.test(w);

function idleLike(w, i) {
  const p = bare(w[i - 1]), n = bare(w[i + 1]), cut = stops(w[i - 1]), comma = /,$/.test(w[i]);
  if (n === "i" && bare(w[i + 2]) === "said") return false;
  if (cut) return true;
  if (AUX.has(p) || SEEM.test(p)) return false;
  if (PERSON_BE.has(p)) {
    const it = ["it", "that", "this", "there"].includes(bare(w[i - 2]));
    return it ? !PICTURE.has(n) && !PRONOUN.has(n) : STRESSER.has(n) || /^\d/.test(n);
  }
  if (comma && (p === "is" || /^\p{Lu}[\p{L}]*['’]s$/u.test(w[i - 1])) && !IT_WORD.has(bare(w[i - 1]).replace("'s", "")) && !IT_WORD.has(bare(w[i - 2]))) return false; // "the judge is like, no"
  if (IT_BE.has(p)) return comma || !(PICTURE.has(n) || PRONOUN.has(n));
  if (closes(w[i]) || p === "much") return false;
  if (comma) return true;
  if (LIKER.has(p) && (OBJECT.has(n) || PRONOUN.has(n) || /.ing$/.test(n))) return false;
  if (LIKER.has(p) && p !== "to" && !NOT_OBJECT.has(n) && !/^\d/.test(n)) return false;
  if (PRONOUN.has(n) && !JOINER.has(p)) return false;
  if (THING.has(p) && (PICTURE.has(n) || PRONOUN.has(n) || /^\p{Lu}/u.test(w[i + 1] ?? ""))) return false;
  if ([1, 2, 3].some((k) => /^(treat|us|behav|dress|talk|speak|sing|danc)(e|ed|s|es|ing)?$/.test(bare(w[i - k]))) && (PICTURE.has(n) || PRONOUN.has(n) || n === "it")) return false;
  if (/^an?$/.test(n) && !JOINER.has(p) && !AMOUNT.has(bare(w[i + 2]))) return false; // "he walked out like a hero"
  return JOINER.has(p) || !(/^\p{Lu}/u.test(w[i + 1] ?? "") && !NOT_OBJECT.has(n)); // "a film like Dune"
}
const ASKED = set("do did if as when what how everything all things would because"), KNOWN = set("how who why where that if whether him her them");
function idleYouKnow(w, i) {
  const p = bare(w[i - 1]), n = bare(w[i + 2]);
  if (ASKED.has(p) && !stops(w[i - 1])) return false;
  return stops(w[i + 1]) || !KNOWN.has(n) && !(n === "what" && !["like", "i"].includes(bare(w[i + 3])));
}

// Each filler: its line, its place in the line, how many words it covers, and roughly when it was said.
const found = new WeakMap();
export function fillersOf(r) {
  if (found.has(r)) return found.get(r);
  const lines = r.lines.map((l) => l.text.split(/\s+/).filter(Boolean)), w = lines.flat(), out = r.ums.map((u) => ({ ...u, size: 1 }));
  let from = 0;
  lines.forEach((line, l) => {
    line.forEach((t, k) => {
      const i = from + k, at = r.lines[l].start + ((k + 0.5) / line.length) * (r.lines[l].end - r.lines[l].start);
      if (bare(t) === "like" && idleLike(w, i)) out.push({ line: l, word: k, size: 1, text: "like", at });
      if (bare(t) === "you" && bare(line[k + 1]) === "know" && !stops(t) && idleYouKnow(w, i)) out.push({ line: l, word: k, size: 2, text: "you know", at });
    });
    from += line.length;
  });
  out.sort((a, b) => a.line - b.line || a.word - b.word);
  found.set(r, out);
  return out;
}
