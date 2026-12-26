// Bài giảng nằm trong Firestore teaching_hanhan/{số}: chỉ admin đọc và ghi được (firestore.rules)
import { fromDocs, toDocs } from './logic.js';

const store = () => window.firebase.firestore();
const col = () => store().collection('teaching_hanhan');

export async function loadRoots() {
  const snap = await col().get();
  return fromDocs(snap.docs.map((d) => d.data()));
}

export async function saveRoots(roots) {
  const old = await col().get();
  const docs = toDocs(roots);
  const batch = store().batch();
  old.docs.filter((d) => Number(d.id) >= docs.length).forEach((d) => batch.delete(d.ref));
  docs.forEach((d) => batch.set(col().doc(String(d.order)), d));
  await batch.commit();
}
