// Turns a recording into words and "ums" (Moonshine) and pauses (audio timing).
// Everything runs on this device.
import { RATE, decode, findPauses, clips } from "./audio.js";
import { align } from "./match.js";

const here = (p) => new URL(`../${p}`, import.meta.url).href;
let words;

// The model's files, with the decoder in two parts because of size limits on some hosts.
const BASE = "vendor/moonshine/model/base/quantized/", MB = 1e6;
const FILES = { "encoder_model.onnx": ["encoder_model.onnx"], "decoder_model_merged.onnx": ["decoder_1of2.onnx", "decoder_2of2.onnx"] };
let got = 0, progress = () => {};
// The files are kept in the browser's own storage, because its normal cache may drop files this large.
const shelf = async () => { try { return await caches.open("speech-base-1"); } catch { return null; } };
async function download(url, get) {
  const kept = await shelf(), copy = await kept?.match(url).catch(() => null);
  if (copy) return copy.blob();
  const res = await get(url);
  if (!res.ok) throw new Error("the speech recognition file couldn't be downloaded");
  const parts = [], reader = res.body.getReader();
  for (let r; !(r = await reader.read()).done; ) { parts.push(r.value); got += r.value.length; progress(got); }
  const file = new Blob(parts);
  await kept?.put(url, new Response(file)).catch(() => {}); // no room is fine: it downloads again next time
  return file;
}

export function loadMoonshine() {
  return (words ??= (async () => {
    const { MoonshineModel, Settings } = await import("../vendor/moonshine/moonshine.min.js");
    Settings.BASE_ASSET_PATH.MOONSHINE = here("vendor/moonshine/");
    Settings.BASE_ASSET_PATH.ONNX_RUNTIME = here("vendor/ort/");
    // Moonshine asks for two whole files, so those two requests are answered with the joined parts.
    const real = globalThis.fetch, name = (u) => String(u?.url ?? u).split("/").pop();
    globalThis.fetch = (u, ...rest) => (FILES[name(u)] && String(u?.url ?? u).includes("/model/base/")
      ? Promise.all(FILES[name(u)].map((f) => download(here(BASE + f), real))).then((b) => new Response(new Blob(b))) : real(u, ...rest));
    try {
      const model = new MoonshineModel("model/base");
      await model.loadModel();
      return model;
    } finally { globalThis.fetch = real; }
  })().catch(async (e) => { words = null; got = 0; try { await caches.delete("speech-base-1"); } catch {} throw e; }));
}

// Moonshine writes an "um" down like any other word. Its time is an estimate
// from where the word sits in its line.
const UM = /^(um+|uh+|uhm+|erm+|hmm+)\W*$/i;
export function findUms(lines) {
  return lines.flatMap((line, l) => line.text.split(/\s+/).filter(Boolean).flatMap((w, i, all) =>
    UM.test(w) ? [{ line: l, word: i, text: w.replace(/\W/g, "").toLowerCase(), at: line.start + ((i + 0.5) / all.length) * (line.end - line.start) }] : []));
}

// Starts the download early, so the first recording doesn't wait for it.
export const warmUp = () => loadMoonshine().catch(() => {});

const breathe = () => new Promise((r) => setTimeout(r));

export async function listen(blob, { onStep = () => {} } = {}) {
  onStep("Preparing audio");
  const samples = await decode(blob);
  const { speech, pauses, wait, faint } = findPauses(samples);
  const result = { length: samples.length / RATE, wait, pauses, faint, lines: [], shape: [] };
  // The loudness over time, 400 steps, for drawing.
  const size = Math.max(1, Math.floor(samples.length / 400));
  for (let i = 0; i + size <= samples.length; i += size) {
    let top = 0;
    for (let j = i; j < i + size; j++) top = Math.max(top, Math.abs(samples[j]));
    result.shape.push(top);
  }

  onStep("Loading speech recognition");
  progress = (n) => onStep(`Downloading speech recognition, ${Math.round(n / MB)} of 63 MB. This happens once.`);
  const moonshine = await loadMoonshine();
  progress = () => {};
  const write = async (a, b) => {
    await breathe();
    a = Math.max(0, a - 0.2); b = Math.min(result.length, b + 0.2);
    // At least one second, because shorter clips make Moonshine guess.
    const clip = new Float32Array(Math.max(RATE, Math.ceil((b - a) * RATE)));
    clip.set(samples.subarray(Math.floor(a * RATE), Math.floor(b * RATE)).subarray(0, clip.length));
    return ((await moonshine.generate(clip)) ?? "").trim();
  };
  // Moonshine hears best with context, so neighbouring stretches are transcribed together, up to 12 seconds.
  const groups = [];
  for (const c of speech.flatMap((s) => clips(s, 12))) {
    if (groups.length && c.end - groups.at(-1)[0].start <= 12) groups.at(-1).push(c);
    else groups.push([c]);
  }
  for (const [i, g] of groups.entries()) {
    onStep(`Transcribing part ${i + 1} of ${groups.length}`);
    const whole = await write(g[0].start, g.at(-1).end);
    if (g.length === 1) { result.lines.push({ start: g[0].start, end: g[0].end, text: whole }); continue; }
    // Each stretch is then heard alone, only to find where the pauses fall in the better text.
    const alone = [];
    for (const c of g) alone.push(split(await write(c.start, c.end)));
    divide(split(whole), alone).forEach((text, n) => text.length && result.lines.push({ start: g[n].start, end: g[n].end, text: text.join(" ") }));
  }

  result.ums = findUms(result.lines);
  return result;
}

const split = (t) => t.split(/\s+/).filter(Boolean);
// Cuts `whole` into as many pieces as `alone` has, at the places that match best.
export function divide(whole, alone) {
  const at = align(whole, alone.flat()), pieces = [];
  let from = 0, seen = 0;
  alone.forEach((words, n) => {
    seen += words.length;
    let to = whole.length;
    if (n < alone.length - 1) {
      // The nearest matched word on either side of the cut.
      const j = at.slice(0, seen).findLastIndex((i) => i >= 0), k = at.findIndex((i, x) => x >= seen && i >= 0);
      const left = j < 0 ? 0 : at[j] + seen - j, right = k < 0 ? whole.length : at[k] - (k - seen);
      to = j < 0 ? right : k < 0 ? left : seen - 1 - j <= k - seen ? left : right;
      to = Math.min(whole.length, Math.max(from, Math.min(to, k < 0 ? whole.length : at[k])));
    }
    pieces.push(whole.slice(from, to));
    from = to;
  });
  return pieces;
}
