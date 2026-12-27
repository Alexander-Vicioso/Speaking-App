// Turns a recording into words and "ums" (Moonshine) and pauses (audio timing).
// Everything runs on this device.
import { RATE, decode, findPauses, clips } from "./audio.js";

const here = (p) => new URL(`../${p}`, import.meta.url).href;
let words;

export function loadMoonshine() {
  return (words ??= (async () => {
    const { MoonshineModel, Settings } = await import("../vendor/moonshine/moonshine.min.js");
    Settings.BASE_ASSET_PATH.MOONSHINE = here("vendor/moonshine/");
    Settings.BASE_ASSET_PATH.ONNX_RUNTIME = here("vendor/ort/");
    const model = new MoonshineModel("model/tiny");
    await model.loadModel();
    return model;
  })().catch((e) => { words = null; throw e; }));
}

// Moonshine writes an "um" down like any other word. Its time is an estimate
// from where the word sits in its line.
const UM = /^(um+|uh+|uhm+|erm+|hmm+)\W*$/i;
export function findUms(lines) {
  return lines.flatMap((line, l) => line.text.split(/\s+/).filter(Boolean).flatMap((w, i, all) =>
    UM.test(w) ? [{ line: l, word: i, text: w.replace(/\W/g, "").toLowerCase(), at: line.start + ((i + 0.5) / all.length) * (line.end - line.start) }] : []));
}

const breathe = () => new Promise((r) => setTimeout(r));

export async function listen(blob, { onStep = () => {} } = {}) {
  onStep("Preparing audio");
  const samples = await decode(blob);
  const { speech, pauses, wait } = findPauses(samples);
  const result = { length: samples.length / RATE, wait, pauses, lines: [], shape: [] };
  // The loudness over time, 400 steps, for drawing.
  const size = Math.max(1, Math.floor(samples.length / 400));
  for (let i = 0; i + size <= samples.length; i += size) {
    let top = 0;
    for (let j = i; j < i + size; j++) top = Math.max(top, Math.abs(samples[j]));
    result.shape.push(top);
  }

  onStep("Loading speech recognition");
  const moonshine = await loadMoonshine();
  const all = speech.flatMap((s) => clips(s));
  for (const [i, c] of all.entries()) {
    onStep(`Transcribing part ${i + 1} of ${all.length}`);
    await breathe();
    const a = Math.max(0, c.start - 0.2), b = Math.min(result.length, c.end + 0.2);
    // At least one second, because shorter clips make Moonshine guess.
    const clip = new Float32Array(Math.max(RATE, Math.ceil((b - a) * RATE)));
    clip.set(samples.subarray(Math.floor(a * RATE), Math.floor(b * RATE)).subarray(0, clip.length));
    const text = ((await moonshine.generate(clip)) ?? "").trim();
    result.lines.push({ start: c.start, end: c.end, text });
  }

  result.ums = findUms(result.lines);
  return result;
}
