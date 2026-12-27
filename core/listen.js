// Turns a recording into words (Moonshine), "ums" (Uhm) and pauses (audio timing).
// Everything runs on this device.
import { RATE, decode, findPauses, clips } from "./audio.js";

const here = (p) => new URL(`../${p}`, import.meta.url).href;
export const SURE = 0.65; // Uhm's own "balanced" setting
let words, ums;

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

export function loadUhm() {
  return (ums ??= (async () => {
    const { Uhm } = await import("@desert-ant-labs/uhm");
    return Uhm.load({ modelBaseUrl: here("vendor/uhm/model/") });
  })().catch((e) => { ums = null; throw e; }));
}

const breathe = () => new Promise((r) => setTimeout(r));

export async function listen(blob, { wantUms = true, onStep = () => {} } = {}) {
  onStep("Getting the audio ready");
  const samples = await decode(blob);
  const { speech, pauses, wait } = findPauses(samples);
  const result = { length: samples.length / RATE, wait, pauses, lines: [], ums: [], umError: null };

  onStep("Loading the word listener");
  const moonshine = await loadMoonshine();
  const all = speech.flatMap((s) => clips(s));
  for (const [i, c] of all.entries()) {
    onStep(`Writing down your words, part ${i + 1} of ${all.length}`);
    await breathe();
    const a = Math.max(0, c.start - 0.2), b = Math.min(result.length, c.end + 0.2);
    // At least one second, because shorter clips make Moonshine guess.
    const clip = new Float32Array(Math.max(RATE, Math.ceil((b - a) * RATE)));
    clip.set(samples.subarray(Math.floor(a * RATE), Math.floor(b * RATE)).subarray(0, clip.length));
    const text = ((await moonshine.generate(clip)) ?? "").trim();
    result.lines.push({ start: c.start, end: c.end, text });
  }

  if (wantUms) {
    onStep("Listening for ums");
    try {
      const uhm = await loadUhm();
      const found = await uhm.detect(samples, RATE, { bias: "recall" });
      result.ums = found.fillers.map(({ start, end, confidence }) => ({ start, end, confidence }));
    } catch (e) {
      console.error(e);
      result.umError = e.message || String(e);
    }
  }
  return result;
}
