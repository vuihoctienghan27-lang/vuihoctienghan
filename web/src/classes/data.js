// Đọc / ghi Firestore cho lớp học
import { db, fieldValue, userDoc } from '../shared/firebase.js';
import { completion, dueText, exerciseId, keyChanges, lessonsIn, millis, nextOrder, oldestDue, rawGrammarId, renamed, stageRenames } from './logic.js';
import { hash } from './quizAttempt.js';

export const TEACHER_EMAIL = 'vuihoctienghan27@gmail.com';
export const folderRef = (id) => db().collection('shared_folders').doc(id);
const now = () => fieldValue().serverTimestamp();
const newId = (prefix, i = 0) => `${prefix}_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`;
const docsOf = async (query) => (await query.get()).docs;

// Mỗi lượt Firestore nhận tối đa 500 thao tác. Thao tác nằm chung lượt thì cùng thành công hoặc cùng không.
async function commit(ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db().batch();
    for (const [type, ref, ...data] of ops.slice(i, i + 400)) batch[type](ref, ...data.filter(Boolean));
    await batch.commit();
  }
}

// ── Nội dung một bài: từ, ngữ pháp, bản gốc ngữ pháp, đề bài tập ──
async function readLesson(folderId, lesson) {
  const ref = folderRef(folderId);
  const [words, grammar, raw, exercise] = await Promise.all([
    docsOf(ref.collection('words').where('listName', '==', lesson)),
    docsOf(ref.collection('grammar').where('listName', '==', lesson)),
    ref.collection('grammar').doc(rawGrammarId(lesson)).get(),
    ref.collection('exercises').doc(exerciseId(lesson)).get(),
  ]);
  return { words, grammar, raw, exercise };
}

async function renameOps(folderId, from, to) {
  const ref = folderRef(folderId);
  const { words, grammar, raw, exercise } = await readLesson(folderId, from);
  const ops = [...words, ...grammar].map((d) => ['update', d.ref, { listName: to }]);
  if (raw.exists) {
    ops.push(['set', ref.collection('grammar').doc(rawGrammarId(to)), { ...raw.data(), lessonName: to, updatedAt: now() }]);
    if (rawGrammarId(to) !== raw.id) ops.push(['delete', raw.ref]);
  }
  if (exercise.exists) {
    const target = ref.collection('exercises').doc(exerciseId(to));
    ops.push(['set', target, { ...exercise.data(), listName: to, updatedAt: now() }]);
    if (target.id !== exercise.id) {
      // bài đã nộp nằm dưới đề bài: chuyển theo để không mất bài làm và điểm của học viên
      for (const d of await docsOf(exercise.ref.collection('submissions'))) ops.push(['set', target.collection('submissions').doc(d.id), d.data()], ['delete', d.ref]);
      ops.push(['delete', exercise.ref]);
    }
  }
  return ops;
}

async function deleteOps(folderId, lesson) {
  const { words, grammar, raw, exercise } = await readLesson(folderId, lesson);
  return [...words, ...grammar, ...[raw, exercise].filter((d) => d.exists)].map((d) => ['delete', d.ref]);
}

async function copyOps(fromId, toId, from, to) {
  const target = folderRef(toId);
  const { words, grammar, raw, exercise } = await readLesson(fromId, from);
  const ops = [
    ...words.map((d, i) => ['set', target.collection('words').doc(newId('w', i)), { ...d.data(), listName: to }]),
    ...grammar.map((d, i) => ['set', target.collection('grammar').doc(newId('g', i)), { ...d.data(), listName: to }]),
  ];
  if (raw.exists) ops.push(['set', target.collection('grammar').doc(rawGrammarId(to)), { ...raw.data(), lessonName: to, updatedAt: now() }]);
  if (exercise.exists) ops.push(['set', target.collection('exercises').doc(exerciseId(to)), { ...exercise.data(), listName: to, updatedAt: now() }]);
  return ops;
}

// Đọc lại lớp ngay trước khi sửa: máy khác có thể vừa thêm bài
async function fresh(folderId) {
  const doc = await folderRef(folderId).get();
  if (!doc.exists) throw new Error('Lớp học không còn tồn tại!');
  return { ...doc.data(), id: doc.id };
}
const mustBeNew = (folder, lesson) => { if ((folder.lessons || []).includes(lesson)) throw new Error(`Đã có bài học "${lesson}" ở đó. Vui lòng đặt tên khác!`); };

// ── Bài học ──
export async function addLesson(folderId, lesson) {
  mustBeNew(await fresh(folderId), lesson);
  await folderRef(folderId).update({ lessons: fieldValue().arrayUnion(lesson), updatedAt: now() });
}

export async function renameLesson(folderId, from, to) {
  const folder = await fresh(folderId);
  mustBeNew(folder, to);
  await commit([['update', folderRef(folderId), { lessons: renamed(folder.lessons, [[from, to]]), updatedAt: now() }], ...await renameOps(folderId, from, to)]);
}

export async function copyLesson(fromId, toId, from, to) {
  mustBeNew(await fresh(toId), to);
  await commit([['update', folderRef(toId), { lessons: fieldValue().arrayUnion(to), updatedAt: now() }], ...await copyOps(fromId, toId, from, to)]);
}

export async function moveLesson(fromId, toId, from, to) {
  if (fromId === toId) return renameLesson(fromId, from, to);
  await copyLesson(fromId, toId, from, to); // chép xong hẳn mới xoá ở lớp cũ
  return deleteLesson(fromId, from);
}

export async function deleteLesson(folderId, lesson) {
  await commit([['update', folderRef(folderId), { lessons: fieldValue().arrayRemove(lesson), updatedAt: now() }], ...await deleteOps(folderId, lesson)]);
}

// ── Giai đoạn ──
export const addStage = (folderId, stage) => folderRef(folderId).update({ subFolders: fieldValue().arrayUnion(stage), updatedAt: now() });

export async function renameStage(folderId, from, to) {
  const folder = await fresh(folderId);
  if ((folder.subFolders || []).includes(to)) throw new Error(`Lớp đã có giai đoạn "${to}"!`);
  const pairs = stageRenames(folder, from, to);
  const ops = (await Promise.all(pairs.map(([a, b]) => renameOps(folderId, a, b)))).flat();
  await commit([['update', folderRef(folderId), { subFolders: folder.subFolders.map((s) => (s === from ? to : s)), lessons: renamed(folder.lessons, pairs), updatedAt: now() }], ...ops]);
}

export async function deleteStage(folderId, stage) {
  const folder = await fresh(folderId);
  const gone = lessonsIn(folder, stage);
  const ops = (await Promise.all(gone.map((l) => deleteOps(folderId, l)))).flat();
  const update = { subFolders: fieldValue().arrayRemove(stage), updatedAt: now(), ...(gone.length && { lessons: fieldValue().arrayRemove(...gone) }) };
  await commit([['update', folderRef(folderId), update], ...ops]);
}

// ── Lớp ──
async function codeIsFree(code, folderId) {
  const used = await docsOf(db().collection('shared_folders').where('keyCode', '==', code));
  if (used.some((d) => d.id !== folderId)) throw new Error(`Mã Key Code "${code}" đã được dùng ở lớp khác. Vui lòng chọn mã khác!`);
}
const newFolder = (uid, name, keyCode, more) => ({ name, keyCode, ownerEmail: TEACHER_EMAIL, ownerUid: uid, lessons: [], ...more, createdAt: now(), updatedAt: now() });

export async function createFolder(uid, name, code) {
  await codeIsFree(code);
  await folderRef(newId('sf')).set(newFolder(uid, name, code));
}

// Chép từ, ngữ pháp, đề bài; không chép học viên và bài nộp
export async function cloneFolder(uid, folder, name, code) {
  await codeIsFree(code);
  const target = folderRef(newId('sf'));
  const ops = (await Promise.all(['words', 'grammar', 'exercises'].map(async (part) => (
    (await docsOf(folderRef(folder.id).collection(part))).map((d) => ['set', target.collection(part).doc(d.id), part === 'exercises' ? { ...d.data(), updatedAt: now() } : d.data()])
  )))).flat();
  await commit([['set', target, newFolder(uid, name, code, { lessons: folder.lessons || [], subFolders: folder.subFolders || [] })], ...ops]);
}

export const renameFolder = (folderId, name) => folderRef(folderId).update({ name, updatedAt: now() });
export async function changeCode(folderId, keyCode) {
  await codeIsFree(keyCode, folderId);
  await folderRef(folderId).update({ keyCode, updatedAt: now() });
}

export async function deleteFolder(folderId) {
  const content = await Promise.all(['words', 'grammar', 'exercises'].map((part) => docsOf(folderRef(folderId).collection(part))));
  await commit([...content.flat().map((d) => ['delete', d.ref]), ['delete', folderRef(folderId)]]); // lớp xoá sau cùng: hỏng giữa chừng vẫn còn lớp để xoá lại
}

export async function syncKeys() {
  const [folders, keys] = await Promise.all([db().collection('shared_folders').get(), db().collection('folder_keys').get()]);
  if (folders.metadata?.fromCache || keys.metadata?.fromCache) return; // bộ nhớ tạm có thể thiếu lớp, xoá theo sẽ mất mã
  const { set, remove } = keyChanges(folders.docs.map((d) => ({ ...d.data(), id: d.id })), Object.fromEntries(keys.docs.map((d) => [d.id, d.data().folderId])));
  const key = (code) => db().collection('folder_keys').doc(code);
  await commit([...remove.map((code) => ['delete', key(code)]), ...set.map(([code, folderId]) => ['set', key(code), { folderId }])]);
}

// ── Học viên ──
// Nhập mã → { id, name, already }; null nếu mã sai
export async function joinFolder(user, code) {
  const key = await db().collection('folder_keys').doc(code).get();
  const folderId = key.exists && key.data().folderId;
  if (!folderId) return null;
  try {
    // Rules đối chiếu mã với lớp rồi mới cho đọc nội dung
    await folderRef(folderId).collection('students').doc(user.uid).set({
      uid: user.uid, keyCode: code, email: user.email || '', displayName: (user.displayName || user.email?.split('@')[0] || 'Học viên').slice(0, 60),
      photoURL: user.photoURL || '', joinedAt: now(), lastActiveAt: now(),
    }, { merge: true });
  } catch (e) {
    if (e.code !== 'permission-denied') throw e;
    const removed = await folderRef(folderId).collection('removed_students').doc(user.uid).get().catch(() => null);
    if (removed?.exists) throw new Error('Giáo viên đã xóa bạn khỏi lớp này. Hãy liên hệ giáo viên để được vào lại.');
    return null;
  }
  const [folder, me] = await Promise.all([folderRef(folderId).get(), userDoc(user.uid).get()]);
  if (!folder.exists) return null;
  const already = ((me.exists && me.data().unlockedSharedFolders) || []).includes(folderId);
  if (!already) await userDoc(user.uid).set({ unlockedSharedFolders: fieldValue().arrayUnion(folderId) }, { merge: true });
  return { id: folderId, name: folder.data().name, already };
}
export const leaveFolder = (uid, folderId) => userDoc(uid).update({ unlockedSharedFolders: fieldValue().arrayRemove(folderId) });

// Hạn nộp của lớp: { tên bài: { due, done, at } }. uid = học viên cần xem đã làm chưa, bỏ trống nếu là giáo viên
export async function readDeadlines(folderId, uid) {
  const exercises = await docsOf(folderRef(folderId).collection('exercises').where('dueAt', '>=', oldestDue(Date.now())));
  const mine = (d, part) => d.ref.collection(part).doc(uid).get().then((x) => x.exists && x.data(), () => null);
  return Object.fromEntries(await Promise.all(exercises.filter((d) => d.data().listName).map(async (d) => {
    const done = uid ? completion(...await Promise.all([mine(d, 'quiz_attempts'), mine(d, 'submissions')])) : { done: false, at: 0 };
    return [d.data().listName, { due: millis(d.data().dueAt), ...done }];
  })));
}

export const readWords = async (folderId, lesson) => {
  const all = folderRef(folderId).collection('words');
  return (await docsOf(lesson ? all.where('listName', '==', lesson) : all)).map((d) => ({ ...d.data(), id: d.id }));
};

export async function readStudents(folderId) {
  const students = await docsOf(folderRef(folderId).collection('students'));
  return Promise.all(students.map(async (d) => ({
    student: { ...d.data(), id: d.id }, progress: Object.fromEntries((await docsOf(d.ref.collection('progress'))).map((p) => [p.id, p.data().status])),
  })));
}

// Quyền và danh sách lớp, chỉ giáo viên ghi được (firestore.rules). access: xem changedAccess()
const studentRef = (folderId, uid) => folderRef(folderId).collection('students').doc(uid);
const removedRef = (folderId, uid) => folderRef(folderId).collection('removed_students').doc(uid);
export const saveAccess = (folderId, uid, access) => studentRef(folderId, uid).update({ access: access || fieldValue().delete() });
export const renameStudent = (folderId, uid, teacherName) => studentRef(folderId, uid).update({ teacherName });
export const readRemoved = async (folderId) => (await docsOf(folderRef(folderId).collection('removed_students'))).map((d) => ({ ...d.data(), id: d.id }));
// Xoá = chuyển bản ghi sang removed_students: mất quyền xem, không nhập mã vào lại được; tiến độ và bài làm vẫn còn để khôi phục
async function moveStudent(from, to, change) {
  const doc = await from.get();
  if (!doc.exists) throw new Error('Học viên không còn trong danh sách này. Hãy đóng cửa sổ rồi mở lại.');
  const { removedAt, ...student } = doc.data();
  await commit([['set', to, { ...student, ...change }], ['delete', from]]);
}
export const removeStudent = (folderId, uid) => moveStudent(studentRef(folderId, uid), removedRef(folderId, uid), { removedAt: now() });
export const restoreStudent = (folderId, uid) => moveStudent(removedRef(folderId, uid), studentRef(folderId, uid));

// ── Trong buổi học ──
export async function addWords(folderId, lesson, words, order) {
  await commit(words.map((w, i) => ['set', folderRef(folderId).collection('words').doc(newId('w', i)), { ...w, listName: lesson, order: order + i, createdAt: now() }]));
}
// ops: [{ type: 'update' | 'delete', id, data }]
export const changeWords = (folderId, ops) => commit(ops.map(({ type, id, data }) => [type, folderRef(folderId).collection('words').doc(id), data]));
export const deleteGrammar = (folderId, id) => folderRef(folderId).collection('grammar').doc(id).delete();

// ── Soạn ngữ pháp ── items: các mục đang có của bài, để xếp mục mới xuống cuối
const grammarCol = (folderId) => folderRef(folderId).collection('grammar');
const rawOp = (folderId, lesson, contentHtml) => ['set', grammarCol(folderId).doc(rawGrammarId(lesson)), { listName: '__raw__', lessonName: lesson, contentHtml, updatedAt: now() }];
// added: [{ title, contentHtml, libId? }]
const newGrammar = (folderId, lesson, added, order, number) => added.map((g, i) => ['set', grammarCol(folderId).doc(newId('g', i)), {
  listName: lesson, index: number + i, title: g.title, contentHtml: g.contentHtml, order: order + i, ...(g.libId && { libId: g.libId }), createdAt: now(), updatedAt: now(),
}]);
export const addGrammar = (folderId, lesson, added, items) => commit(newGrammar(folderId, lesson, added, nextOrder(items), items.length + 1));
export const changeGrammar = (folderId, id, { title, contentHtml }) => grammarCol(folderId).doc(id).update({ title, contentHtml, updatedAt: now() });

// Thay toàn bộ ngữ pháp của bài bằng các mục mới. Ghi xong mới xoá mục cũ: hỏng giữa chừng thì thừa chứ không mất
export async function replaceGrammar(folderId, lesson, added, raw) {
  const old = await docsOf(grammarCol(folderId).where('listName', '==', lesson));
  await commit([...newGrammar(folderId, lesson, added, 0, 1), rawOp(folderId, lesson, raw), ...old.map((d) => ['delete', d.ref])]);
}
export async function readRawGrammar(folderId, lesson) {
  const doc = await grammarCol(folderId).doc(rawGrammarId(lesson)).get();
  return doc.exists ? doc.data() : null;
}

// Mức ghi nhớ: một bản của riêng người học, một bản trong lớp để giáo viên theo dõi. Giáo viên tự học thử thì không ghi vào lớp, để khỏi thành "học viên".
export async function saveStatus(user, folderId, wordId, status, teacher) {
  const own = userDoc(user.uid).collection('shared_progress').doc(`${folderId}_${wordId}`).set({ folderId, wordId, status, updatedAt: now() }, { merge: true });
  if (teacher) return own;
  const student = folderRef(folderId).collection('students').doc(user.uid);
  return Promise.all([own, commit([
    ['set', student, { uid: user.uid, email: user.email || '', displayName: (user.displayName || user.email?.split('@')[0] || 'Học viên').slice(0, 60), photoURL: user.photoURL || '', lastActiveAt: now() }, { merge: true }],
    ['set', student.collection('progress').doc(wordId), { wordId, status, updatedAt: now() }, { merge: true }],
  ])]);
}

// ── Bài tập ── bài tương tác lưu ở quiz_attempts/{uid}, bài viết nộp ở submissions/{uid}
export const exerciseRef = (folderId, exId) => folderRef(folderId).collection('exercises').doc(exId);
const attemptRef = (uid, folderId, exId) => exerciseRef(folderId, exId).collection('quiz_attempts').doc(uid);
const nameOf = (user) => user.displayName || user.email?.split('@')[0] || '';

export async function readSavedAttempt(uid, folderId, exId) {
  const doc = await attemptRef(uid, folderId, exId).get();
  return doc.exists ? doc.data() : null;
}
export const saveAttempt = (user, folderId, exId, lesson, state) => attemptRef(user.uid, folderId, exId).set({
  ...state, lessonName: lesson.slice(0, 300), studentName: nameOf(user).slice(0, 60), studentEmail: (user.email || '').slice(0, 200), updatedAt: now(),
});
export const clearAttempt = (uid, folderId, exId) => attemptRef(uid, folderId, exId).delete();

export const submitWork = (user, folderId, exId, html, text) => exerciseRef(folderId, exId).collection('submissions').doc(user.uid).set({
  studentUid: user.uid, studentName: nameOf(user) || 'Học viên', studentEmail: user.email || '', studentPhoto: user.photoURL || '',
  studentWorksheetHtml: html, originalText: text, status: 'submitted', submittedAt: now(),
}, { merge: true });

// Sổ câu sai: trả lời sai thì ghi vào; trả lời đúng câu từng sai thì cộng chuỗi đúng, đủ 2 lần là đã thuộc
export async function saveMistake(uid, { folderId, exId, lesson, item, data }, correct) {
  const ref = userDoc(uid).collection('mistakes').doc(`qz_${hash(`${folderId}|${exId}|${item}`)}`);
  const doc = await ref.get(), old = doc.exists ? doc.data() : null;
  if (correct) {
    if (!old || old.mastered) return;
    const streak = (old.streak || 0) + 1;
    await ref.update({ streak, lastReviewAt: now(), ...(streak >= 2 && { mastered: true, masteredAt: now() }) });
    return;
  }
  await ref.set({
    source: 'quiz', skill: 'quiz', refId: `quiz/${folderId}/${exId}`, refName: `Bài tập lớp: ${lesson}`.slice(0, 300), url: 'classes.html', ...data,
    wrongCount: fieldValue().increment(1), streak: 0, mastered: false, lastWrongAt: now(),
    ...(!old && { createdAt: now() }), ...(old?.mastered && { masteredAt: fieldValue().delete() }),
  }, { merge: true });
}

// ── Bài tập, phần giáo viên ──
// quiz: các câu của đề tương tác; đề viết tay thì bỏ trống
export const savePrompt = (folderId, exId, lesson, promptHtml, promptText, quiz) => exerciseRef(folderId, exId).set({
  listName: lesson, promptHtml, promptText, quiz: quiz || fieldValue().delete(), updatedAt: now(),
}, { merge: true });
export const deletePrompt = (folderId, exId) => exerciseRef(folderId, exId).delete();
export const saveDue = (folderId, exId, dueAt) => exerciseRef(folderId, exId).set({ dueAt: dueAt || fieldValue().delete() }, { merge: true });
export const saveGrade = (folderId, exId, uid, { correctedHtml, score, teacherFeedback }) => exerciseRef(folderId, exId).collection('submissions').doc(uid).set({
  correctedHtml, score, teacherFeedback, status: 'graded', gradedAt: now(),
}, { merge: true });
export const readRoster = async (folderId) => (await docsOf(folderRef(folderId).collection('students'))).map((d) => ({ ...d.data(), id: d.id }));

// Nhắc học viên chưa làm: mỗi người một thông báo ở chuông trên thanh menu
export function remind(user, folderId, lesson, due, uids) {
  const query = new URLSearchParams({ sf: folderId, sl: lesson }).toString();
  const link = `classes.html?${query.length < 285 ? query : `f=${folderId}`}`; // rules chỉ nhận link tới 300 ký tự
  return commit(uids.map((userId) => ['set', db().collection('notifications').doc(), {
    userId, type: 'deadline', fromUserId: user.uid, fromUserName: (user.displayName || 'Giáo viên').slice(0, 60),
    message: `Nhắc làm bài tập "${lesson.slice(0, 120)}"${due ? ` — hạn ${dueText(due)}` : ''}`.slice(0, 500), link, read: false, createdAt: now(),
  }]));
}
