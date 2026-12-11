// Each exported copy keeps its own edits, including on shared file:// origins.
const marker = document.getElementById('garden-portable-save');
export const portableSeed = marker ? JSON.parse(marker.textContent) : null;
const prefix = portableSeed ? 'garden-share/' + portableSeed.revision + '/' : '';
export const plazaReceipt = 'pastel-garden-plaza-clear-v1';
const pending = new Map();
let sessionOnly = false;

function showSessionNotice() {
  sessionOnly = true;
  const note = document.getElementById('storage-note');
  if (note) note.hidden = false;
}
export const gardenStorage = {
  getItem(key) {
    if (pending.has(key)) return pending.get(key);
    try { return window.localStorage.getItem(prefix + key); }
    catch { showSessionNotice(); return null; }
  },
  setItem(key,value) {
    if (!sessionOnly) {
      try { window.localStorage.setItem(prefix + key,value); return; }
      catch { showSessionNotice(); }
    }
    pending.set(key,String(value));
  },
  removeItem(key) {
    if (!sessionOnly) {
      try { window.localStorage.removeItem(prefix + key); return; }
      catch { showSessionNotice(); }
    }
    pending.set(key,null);
  }
};

export function matchesStorageEvent(event,key) {
  if (event.key!==null && event.key!==prefix+key) return false;
  try { return !event.storageArea || event.storageArea===window.localStorage; }
  catch { return false; }
}
