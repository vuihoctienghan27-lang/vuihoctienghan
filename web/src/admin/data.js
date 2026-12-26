// Đọc/ghi Firestore của trang soạn. Trang này không nạp auth.js nên lấy thẳng từ firebase.
import { buildLessons, creditsFor, newId, splitMedia } from './logic.js';

const db = () => window.firebase.firestore();
const values = () => window.firebase.firestore.FieldValue;
const stamp = () => ({ updatedAt: values().serverTimestamp() });
const bump = () => ({ version: values().increment(1), ...stamp() });
const born = () => ({ ownerUid: window.firebase.auth().currentUser.uid, createdAt: values().serverTimestamp(), ...stamp() });
const curRef = (id) => db().collection('curricula').doc(id);
const lessonRef = (curId, id) => curRef(curId).collection('lessons').doc(id);
const mediaOf = (curId, lessonId) => curRef(curId).collection('media').where('lesson', '==', lessonId).get();
const list = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));

// ops: [(batch) => void]; Firestore cho tối đa 500 thao tác / batch
async function commit(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db().batch();
    ops.slice(i, i + 400).forEach((op) => op(batch));
    await batch.commit();
  }
}

export const listCurricula = async () => list(await db().collection('curricula').get());
export const listFolders = async () => list(await db().collection('shared_folders').get());
export async function folderContent(id) {
  const ref = db().collection('shared_folders').doc(id);
  const [words, grammar] = await Promise.all([ref.collection('words').get(), ref.collection('grammar').get()]);
  return { words: list(words), grammar: list(grammar) };
}
export const listLessons = async (curId) => list(await curRef(curId).collection('lessons').get());
export async function getLesson(curId, id) {
  const snap = await lessonRef(curId, id).get();
  return snap.exists ? snap.data() : null;
}

export async function createCurriculum(info) {
  const id = newId('cur_');
  await curRef(id).set({ ...info, stages: [], units: [], version: 1, ...born() });
  return id;
}
// Ghi các bài trước, giáo trình sau cùng: lỗi giữa chừng thì không hiện giáo trình dở dang.
// keepStages = thứ tự giai đoạn của file gốc (kể cả giai đoạn trống)
export async function createFromLessons(info, rawLessons, { source, keepStages = [] } = {}) {
  const id = newId('cur_');
  const { stages, units, lessons } = buildLessons(rawLessons);
  await commit(lessons.map((x) => (b) => b.set(lessonRef(id, x.id), { ...x.lesson, ...stamp() })));
  await curRef(id).set({
    title: info.title, level: info.level || 'other', icon: info.icon || '📘', description: info.description || '', order: info.order ?? 999,
    stages: [...new Set([...keepStages, ...stages])], units, version: 1, ...(source && { source }), ...born(),
  });
  return id;
}
export const updateInfo = (curId, info) => curRef(curId).update({ ...info, ...stamp() });
export async function deleteCurriculum(curId) {
  const [lessons, media] = await Promise.all(['lessons', 'media'].map((name) => curRef(curId).collection(name).get()));
  await commit([...lessons.docs, ...media.docs].map((d) => (b) => b.delete(d.ref)));
  await curRef(curId).delete();
}

// Ghi lại danh sách bài. restaged = các bài đổi giai đoạn, phải sửa cả doc bài
export const saveUnits = (curId, units, restaged, extra) => commit([
  ...restaged.map((u) => (b) => b.update(lessonRef(curId, u.id), { stage: u.stage })),
  (b) => b.update(curRef(curId), { units, ...extra, ...bump() }),
]);
export const createLesson = (curId, unit, units) => commit([(b) => {
  b.set(lessonRef(curId, unit.id), { title: unit.title, stage: unit.stage, words: [], grammar: [], version: 1, ...stamp() });
  b.update(curRef(curId), { units, ...bump() });
}]);
export const saveLesson = (curId, id, lesson, units) => commit([(b) => {
  b.set(lessonRef(curId, id), { ...lesson, ...stamp() }, { merge: true });
  b.update(curRef(curId), { units, ...bump() });
}]);
export async function deleteLesson(curId, id, units) {
  const media = await mediaOf(curId, id);
  await commit([(b) => {
    media.docs.forEach((d) => b.delete(d.ref));
    b.delete(lessonRef(curId, id));
    b.update(curRef(curId), { units, ...bump() });
  }]);
}
// plan: [{ id, set }] từ planListening / planExtra
export const savePlan = (curId, plan, units) => commit([
  ...plan.map((x) => (b) => b.set(lessonRef(curId, x.id), { ...x.set, ...bump() }, { merge: true })),
  (b) => b.update(curRef(curId), { units, ...bump() }),
]);

// ---------- ảnh. Hai loại doc của một bài: ảnh thường và ảnh bài tập (kind 'wb'), thay loại này không đụng loại kia
const isWorkbook = (d) => d.data().kind === 'wb';
const merged = (docs, field) => Object.assign({}, ...docs.map((d) => d.data()[field] || {}));

export async function lessonMedia(curId, lessonId) {
  return merged((await mediaOf(curId, lessonId)).docs, 'items');
}
const replaceOps = (curId, lessonId, old, parts, toDoc) => [
  ...old.map((d) => (b) => b.delete(d.ref)),
  ...parts.map((items, n) => (b) => {
    const [name, doc] = toDoc(items, n);
    b.set(curRef(curId).collection('media').doc(`${lessonId}_${name}`), { lesson: lessonId, items, ...doc });
  }),
];
function writePictures(curId, lessonId, docs, items, credits) {
  const workbook = merged(docs.filter(isWorkbook), 'items');
  const own = Object.fromEntries(Object.entries(items).filter(([id]) => !Object.hasOwn(workbook, id)));
  return commit(replaceOps(curId, lessonId, docs.filter((d) => !isWorkbook(d)), splitMedia(own),
    (part, n) => [n, { part: n, credits: creditsFor(part, credits) }]));
}
export async function replacePictures(curId, lessonId, items, credits) {
  await writePictures(curId, lessonId, (await mediaOf(curId, lessonId)).docs, items, credits);
}
// Đổi (hoặc xoá, value rỗng) một ảnh. Luôn đọc lại ảnh đang lưu để không làm mất ảnh khác
export async function savePicture(curId, lessonId, id, value) {
  const { docs } = await mediaOf(curId, lessonId);
  const own = docs.filter((d) => !isWorkbook(d));
  const items = merged(own, 'items'), credits = merged(own, 'credits');
  delete credits[id]; // ảnh mới do giáo viên chọn, không còn nguồn cũ
  if (value) items[id] = value; else delete items[id];
  await writePictures(curId, lessonId, docs, items, credits);
}
export async function replaceExercisePictures(curId, lessonId, items) {
  const { docs } = await mediaOf(curId, lessonId);
  await commit(replaceOps(curId, lessonId, docs.filter(isWorkbook), splitMedia(items), (_, n) => [`wb_${n}`, { part: 100 + n, kind: 'wb', credits: {} }]));
}
