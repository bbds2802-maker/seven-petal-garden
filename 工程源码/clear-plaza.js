import { Box3, Matrix4 } from 'three';
import { gardenStorage, plazaReceipt, portableSeed } from './garden-storage.js';
import { clearingRadius } from './park-terrain.js';

// Run after restoring personal transforms. An exported garden carries the receipt
// so a later deliberate move onto the plaza remains an ordinary saved edit.
export function clearPlazaSprouts(library, deletedKey, savedDeletions, status) {
  let alreadyApplied = false;
  try { alreadyApplied = gardenStorage.getItem(plazaReceipt) === '1'; } catch {}
  if (alreadyApplied || portableSeed?.plazaCleared) {
    if (!alreadyApplied) { try { gardenStorage.setItem(plazaReceipt,'1'); } catch {} }
    return;
  }
  const box = new Box3(), delta = new Matrix4(), removed = [];
  for (const entry of library.entries) {
    if (entry.deleted || !(Number.isInteger(entry.sproutIndex) || entry.item?.sproutFamily) || !entry.box) continue;
    entry.object.updateMatrix();
    delta.multiplyMatrices(entry.object.matrix, entry.inverse);
    box.copy(entry.box).applyMatrix4(delta);
    const x = Math.max(0, box.min.x, -box.max.x);
    const z = Math.max(0, box.min.z, -box.max.z);
    if (Math.hypot(x,z) > clearingRadius) continue;
    library.setDeleted(entry, true);
    removed.push(entry.id);
  }
  try {
    const ids = savedDeletions();
    for (const id of removed) ids.add(id);
    if (removed.length) gardenStorage.setItem(deletedKey, JSON.stringify([...ids]));
    gardenStorage.setItem(plazaReceipt, '1');
  } catch { status.textContent = '已清空圆心，当前浏览器未能保存。'; }
}
