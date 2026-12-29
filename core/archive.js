// Recordings that are kept between visits: the benchmark answers, and the last 30 days of scored answers. They stay in this browser.
const open = () => new Promise((yes, no) => {
  const ask = indexedDB.open("speaking", 2);
  ask.onupgradeneeded = () => { for (const name of ["takes", "answers"]) if (!ask.result.objectStoreNames.contains(name)) ask.result.createObjectStore(name, { keyPath: "id" }); };
  ask.onsuccess = () => { ask.result.onversionchange = () => ask.result.close(); yes(ask.result); };
  ask.onerror = () => no(ask.error);
});
async function run(mode, work, name = "takes") {
  const db = await open();
  try {
    return await new Promise((yes, no) => {
      const change = db.transaction(name, mode), ask = work(change.objectStore(name));
      change.oncomplete = () => yes(ask.result);
      change.onerror = change.onabort = () => no(change.error);
    });
  } finally { db.close(); }
}
// Each take is { id, q, date, blob, numbers, text }. A second answer on the same day replaces the first.
export const saveTake = (take) => { navigator.storage?.persist?.().catch(() => {}); return run("readwrite", (s) => s.put({ ...take, id: `${take.date} ${take.q}` })); };
export const allTakes = () => run("readonly", (s) => s.getAll());
export const clearTakes = () => run("readwrite", (s) => s.clear());

// The recordings behind one scored answer: { id, date, clips }. "stay" holds the ids to keep past 30 days.
export async function saveAnswer(answer, stay = new Set()) {
  await run("readwrite", (s) => s.put(answer), "answers");
  const limit = new Date();
  limit.setDate(limit.getDate() - 30);
  for (const id of await run("readonly", (s) => s.getAllKeys(), "answers")) if (id < limit.getTime() && !stay.has(id)) await run("readwrite", (s) => s.delete(id), "answers");
}
export const allAnswers = () => run("readonly", (s) => s.getAll(), "answers");
export const clearAnswers = () => run("readwrite", (s) => s.clear(), "answers");
