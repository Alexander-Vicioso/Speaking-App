// The hearing test: can the app hear words, ums and pauses?
import { $, el, secs, recorder } from "../core/ui.js";

// The one script Claude may write. It tests the tools and isn't practice.
// "umbrella", "drummer", "summer" and "another" are there to tempt a false alarm.
const SCRIPT = [
  "So last summer I um left my umbrella on the train, and I um went back to look for it.", null,
  "The man at the desk um said another person had um picked it up. He was a drummer, um, with a very loud van.", null,
  "I um called him twice. The second time um he answered, and we um met near the station. He gave it back, um, and it was raining, so um that worked out.",
];
for (const part of SCRIPT) {
  if (part === null) { $("script").append(el("i", { title: "Stop for two seconds" })); continue; }
  for (const bit of part.split(/\b(um)\b/)) $("script").append(bit === "um" ? el("b", { textContent: "um" }) : bit);
}
$("testRec").append(recorder("Record passage", (r, blob) => showTest(r, blob, 10), { track: false, prompt: SCRIPT.map((p) => p?.trim() ?? "[pause]").join(" ") }));
$("freeRec").append(recorder("Record speech", (r, blob) => showTest(r, blob, null), { track: false }));

function playPart(audio, at) {
  audio.currentTime = Math.max(0, at - 1.5);
  audio.play().catch(() => {});
  clearTimeout(audio.stopper);
  audio.stopper = setTimeout(() => audio.pause(), 3000);
}

// planted: how many ums the script had, or null for free talk, where Alexander counts first.
function showTest(r, blob, planted) {
  const audio = el("audio", { controls: true, src: URL.createObjectURL(blob) });
  const ums = r.ums.map((u) => ({ ...u, wrong: false }));
  const verdict = el("p", { className: "verdict" });
  const said = el("input", { type: "number", min: 0, max: 200, value: planted ?? "", id: "said" });
  const heard = el("div", { className: "heard" }), tools = el("div", { className: "row" });

  const judge = () => {
    const wrong = ums.filter((u) => u.wrong).length, right = ums.length - wrong, total = Number(said.value);
    if (said.value === "") { verdict.textContent = "Enter your count"; return; }
    if (!total && !ums.length) { verdict.textContent = "No filler words were spoken or detected. Record a longer sample."; return; }
    const pass = right >= total * 0.7 && wrong <= 2;
    verdict.textContent = `Detected ${right} of ${total}, with ${wrong} incorrect. ${pass ? "Passed." : "Not passed."}`;
  };

  r.lines.forEach((line, l) => {
    const before = l ? r.pauses.find((p) => p.start >= r.lines[l - 1].end - 0.05 && p.end <= line.start + 0.05) : null;
    if (before) {
      const len = before.end - before.start;
      const gap = el("span", { className: "gap", textContent: secs(len), title: `Pause at ${secs(before.start)}` });
      gap.style.width = `${Math.min(220, 40 + len * 40)}px`;
      heard.append(gap);
    }
    line.text.split(/\s+/).filter(Boolean).forEach((w, i) => {
      const u = ums.find((x) => x.line === l && x.word === i);
      if (!u) { heard.append(` ${w} `); return; }
      const chip = el("button", { className: "um", textContent: u.text, title: `Around ${secs(u.at)}` });
      chip.onclick = () => {
        playPart(audio, u.at);
        tools.replaceChildren(`Around ${secs(u.at)}: `, el("button", {
          className: "quiet", textContent: u.wrong ? "This is a filler word" : "Not a filler word",
          onclick: () => { u.wrong = !u.wrong; chip.classList.toggle("no", u.wrong); tools.replaceChildren(); judge(); },
        }));
      };
      heard.append(chip);
    });
  });

  const copy = el("button", { textContent: "Copy results" });
  copy.onclick = async () => {
    const text = [
      `ACCURACY CHECK, ${planted === null ? "FREE TALK" : "SCRIPT"}, ${new Date().toLocaleString()}`,
      navigator.userAgent,
      verdict.textContent,
      `Length ${secs(r.length)}, started after ${secs(r.wait)}, pauses: ${r.pauses.length}`,
      `Words heard: ${r.lines.map((l) => l.text).join(" / ")}`,
      `Pauses: ${r.pauses.map((p) => `${secs(p.start)} for ${secs(p.end - p.start)}`).join(", ") || "none"}`,
      `Marked as false alarms: ${ums.filter((u) => u.wrong).map((u) => secs(u.at)).join(", ") || "none"}`,
    ].join("\n");
    try { await navigator.clipboard.writeText(text); copy.textContent = "Copied"; }
    catch { tools.replaceChildren(el("textarea", { value: text, readOnly: true })); }
  };

  const rest = el("div", {},
    el("p", { textContent: "Select a filler word to hear it. Mark it if it was detected incorrectly." }),
    heard, tools,
    el("div", { className: "facts" },
      el("div", {}, el("b", { textContent: secs(r.wait) }), "to first word"),
      el("div", {}, el("b", { textContent: r.pauses.length }), `pause${r.pauses.length === 1 ? "" : "s"} over half a second`),
      el("div", {}, el("b", { textContent: secs(r.length) }), "recorded")),
    copy);
  const reveal = () => { rest.hidden = said.value === ""; judge(); };
  said.onchange = reveal;
  if (planted !== null) said.oninput = judge;
  $("testOut").replaceChildren(verdict,
    el("label", { htmlFor: "said", textContent: planted === null ? "Listen to the recording and enter how many times you said um or uh, then press Enter." : "Filler words spoken" }), said, audio, rest,
    el("p", { className: "dim", textContent: "Recordings are kept in this tab only and are removed when it closes." }));
  reveal();
  $("testOut").scrollIntoView({ block: "start" });
}

