// Records the mic and works out where the speech and the pauses are.
export const RATE = 16000;
const FRAME = 320; // 20 ms

// "hear", if given, gets the last 85 ms of sound about 16 times a second, for anything drawn live.
export async function startRecording(onLevel, hear) {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Noise suppression can swallow a quiet "um", and automatic volume hides how loud each word was, so both are off.
    // A quiet recording is made louder afterward, all of it by the same amount.
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = new AudioContext();
  const meter = ctx.createAnalyser();
  meter.fftSize = hear ? 4096 : 1024;
  ctx.createMediaStreamSource(stream).connect(meter);
  const buf = new Float32Array(meter.fftSize);
  const recorder = new MediaRecorder(stream);
  const parts = [];
  recorder.ondataavailable = (e) => parts.push(e.data);
  recorder.start();
  const started = performance.now();
  const timer = setInterval(() => {
    meter.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const time = (performance.now() - started) / 1000;
    onLevel(Math.sqrt(sum / buf.length), time);
    hear?.(buf, ctx.sampleRate, time);
  }, 60);
  return {
    async stop() {
      clearInterval(timer);
      const done = new Promise((r) => (recorder.onstop = r));
      recorder.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      const raw = new Blob(parts, { type: recorder.mimeType });
      return audible(raw).catch((e) => { console.warn(e); return raw; });
    },
  };
}

// Any recording to one channel at 16,000 samples a second, at a normal volume.
export const decode = (blob) => decodeAt(blob, RATE);
async function decodeAt(blob, rate) {
  const ctx = new OfflineAudioContext(1, 1, rate);
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  const out = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * rate)), rate);
  const src = out.createBufferSource();
  src.buffer = audio;
  src.connect(out.destination);
  src.start();
  return lift((await out.startRendering()).getChannelData(0), rate);
}
// Raises a quiet recording by one fixed amount, 30 dB at most, so the differences inside it stay as they were.
function lift(x, rate) {
  const size = rate / 50, n = Math.floor(x.length / size), power = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let j = i * size; j < (i + 1) * size; j++) power[i] += x[j] ** 2 / size;
  const loud = power.sort()[Math.floor(n * 0.95)] ?? 0, gain = loud ? Math.min(31.6, 0.1 / Math.sqrt(loud)) : 1;
  if (gain > 1.05) for (let i = 0; i < x.length; i++) x[i] = Math.max(-1, Math.min(1, x[i] * gain));
  return x;
}
// The recording at a normal volume, as a plain WAV file, so that a quiet microphone can still be heard when it is played back.
async function audible(blob) {
  const rate = 24000, x = await decodeAt(blob, rate), out = new DataView(new ArrayBuffer(44 + x.length * 2));
  const text = (at, t) => [...t].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); out.setUint32(4, 36 + x.length * 2, true); text(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); text(36, "data"); out.setUint32(40, x.length * 2, true);
  for (let i = 0; i < x.length; i++) out.setInt16(44 + i * 2, x[i] * 32767, true);
  return new Blob([out], { type: "audio/wav" });
}

// Returns stretches of speech, the pauses between them, and the wait before the first word.
export function findPauses(samples, minPause = 0.5) {
  const n = Math.floor(samples.length / FRAME);
  const db = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let j = i * FRAME; j < (i + 1) * FRAME; j++) sum += samples[j] ** 2;
    db[i] = 10 * Math.log10(sum / FRAME + 1e-10);
  }
  const sorted = Float32Array.from(db).sort();
  const quiet = Math.max(-80, sorted[Math.floor(n * 0.1)] ?? -80);
  const loud = sorted[Math.floor(n * 0.95)] ?? -80;
  if (loud < -55 || !n) return { speech: [], pauses: [], wait: 0 };
  // With almost no silence in the clip, "quiet" is really speech, so cap it.
  const line = Math.min(quiet + Math.max(6, (loud - quiet) * 0.3), loud - 14);

  const runs = [];
  for (let i = 0; i < n; i++) {
    if (db[i] < line) continue;
    const last = runs.at(-1);
    if (last && i - last[1] <= 8) last[1] = i + 1;
    else runs.push([i, i + 1]);
  }
  const speech = [];
  for (const [a, b] of runs) {
    if (b - a < 4) continue; // a click, not a word
    const start = a * 0.02, end = b * 0.02, last = speech.at(-1);
    if (last && start - last.end < minPause) { last.gaps.push([last.end, start]); last.end = end; }
    else speech.push({ start, end, gaps: [] });
  }
  const pauses = speech.slice(1).map((s, i) => ({ start: speech[i].end, end: s.start }));
  return { speech, pauses, wait: speech[0]?.start ?? 0, faint: loud < -42 || loud - quiet < 18 };
}

// Long stretches are cut at their widest small gap, because Moonshine works best on short clips.
export function clips(stretch, max = 10) {
  if (stretch.end - stretch.start <= max + 0.01) return [stretch]; // the margin absorbs rounding, which could otherwise cut the same piece forever
  const inside = stretch.gaps.filter(([a, b]) => a - stretch.start > 1 && stretch.end - b > 1);
  const cut = inside.length
    ? inside.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x))
    : [stretch.start + max, stretch.start + max];
  return [
    ...clips({ start: stretch.start, end: cut[0], gaps: stretch.gaps.filter((g) => g[1] <= cut[0]) }, max),
    ...clips({ start: cut[1], end: stretch.end, gaps: stretch.gaps.filter((g) => g[0] >= cut[1]) }, max),
  ];
}
