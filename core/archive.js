// Recordings that are kept between visits: the benchmark answers only. They stay in this browser.
const open = () => new Promise((yes, no) => {
  const ask = indexedDB.open("speaking", 1);
  ask.onupgradeneeded = () => ask.result.createObjectStore("takes", { keyPath: "id" });
  ask.onsuccess = () => yes(ask.result);
  ask.onerror = () => no(ask.error);
});
async function run(mode, work) {
  const db = await open();
  try {
    return await new Promise((yes, no) => {
      const change = db.transaction("takes", mode), ask = work(change.objectStore("takes"));
      change.oncomplete = () => yes(ask.result);
      change.onerror = change.onabort = () => no(change.error);
    });
  } finally { db.close(); }
}
// Each take is { id, q, date, blob, numbers, text }. A second answer on the same day replaces the first.
export const saveTake = (take) => { navigator.storage?.persist?.().catch(() => {}); return run("readwrite", (s) => s.put({ ...take, id: `${take.date} ${take.q}` })); };
export const allTakes = () => run("readonly", (s) => s.getAll());
export const clearTakes = () => run("readwrite", (s) => s.clear());
