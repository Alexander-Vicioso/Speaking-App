// Records the mic and works out where the speech and the pauses are.
export const RATE = 16000;
const FRAME = 320; // 20 ms

export async function startRecording(onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Noise suppression can swallow a quiet "um", so it is off.
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  });
  const ctx = new AudioContext();
  const meter = ctx.createAnalyser();
  meter.fftSize = 1024;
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
    onLevel(Math.sqrt(sum / buf.length), (performance.now() - started) / 1000);
  }, 60);
  return {
    async stop() {
      clearInterval(timer);
      const done = new Promise((r) => (recorder.onstop = r));
      recorder.stop();
      await done;
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      return new Blob(parts, { type: recorder.mimeType });
    },
  };
}

// Any recording to 16,000 samples a second, one channel.
export async function decode(blob) {
  const ctx = new OfflineAudioContext(1, 1, RATE);
  const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
  if (audio.numberOfChannels === 1 && audio.sampleRate === RATE) return audio.getChannelData(0); // already right, so no second copy
  const out = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * RATE)), RATE);
  const src = out.createBufferSource();
  src.buffer = audio;
  src.connect(out.destination);
  src.start();
  return (await out.startRendering()).getChannelData(0);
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
  if (stretch.end - stretch.start <= max) return [stretch];
  const inside = stretch.gaps.filter(([a, b]) => a - stretch.start > 1 && stretch.end - b > 1);
  const cut = inside.length
    ? inside.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x))
    : [stretch.start + max, stretch.start + max];
  return [
    ...clips({ start: stretch.start, end: cut[0], gaps: stretch.gaps.filter((g) => g[1] <= cut[0]) }, max),
    ...clips({ start: cut[1], end: stretch.end, gaps: stretch.gaps.filter((g) => g[0] >= cut[1]) }, max),
  ];
}
