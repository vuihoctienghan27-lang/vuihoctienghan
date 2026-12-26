import { useEffect, useMemo, useState } from 'react';
import { db, fieldValue, userDoc, useUid } from '../shared/firebase.js';
import { DAILY, dailyLessons, dailySync, folderNames, HOME, migration, toWords } from './logic.js';

const vocabulary = (uid) => userDoc(uid).collection('vocabulary');
const warn = (what) => (e) => console.warn(`[Sổ từ] ${what}:`, e && e.message);

// Firestore nhận tối đa 500 thao tác mỗi lượt
export async function commit(uid, ops) {
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db().batch();
    for (const { type, id, data, stamp } of ops.slice(i, i + 400)) {
      const ref = vocabulary(uid).doc(id);
      if (type === 'delete') batch.delete(ref);
      else if (type === 'update') batch.update(ref, data);
      else batch.set(ref, stamp ? { ...data, savedAt: fieldValue().serverTimestamp() } : data, { merge: true });
    }
    await batch.commit();
  }
}

// Luôn dùng arrayUnion/arrayRemove, không ghi đè cả mảng: trang khác có thể vừa thêm thư mục
export const addLists = (uid, names) => (names.length ? userDoc(uid).set({ vocabLists: fieldValue().arrayUnion(...names) }, { merge: true }) : null);
export const removeLists = (uid, names) => (names.length ? userDoc(uid).set({ vocabLists: fieldValue().arrayRemove(...names) }, { merge: true }) : null);

export const syncDaily = (uid, docs) => commit(uid, dailySync(docs, dailyLessons(window.getDailyVocab)));

export function useNotebook() {
  const uid = useUid();
  const [lists, setLists] = useState(null); // { names, live } — live: máy chủ đã trả lời, không phải bộ nhớ tạm
  const [docs, setDocs] = useState(null); //   { all, live }

  useEffect(() => {
    if (uid === null) window.location.href = 'index.html';
    if (!uid) return undefined;
    window.currentUserUid = uid; // srs.js, vocab-game.js, curriculum-personal.js đọc biến này
    const stopUser = userDoc(uid).onSnapshot((doc) => {
      setLists({ names: (doc.exists && doc.data().vocabLists) || [], live: !doc.metadata.fromCache });
    }, warn('Không đọc được thư mục'));
    const stopWords = vocabulary(uid).onSnapshot((snap) => {
      setDocs({ all: snap.docs.map((d) => ({ ...d.data(), id: d.id })), live: !snap.metadata.fromCache });
    }, warn('Không đọc được từ vựng'));
    window.SRS?.init();
    return () => { stopUser(); stopWords(); };
  }, [uid]);

  // Một lần mỗi khi mở trang: sắp xếp dữ liệu đời cũ, cập nhật từ vựng mỗi ngày
  const ready = !!uid && !!lists?.live && !!docs?.live;
  useEffect(() => {
    if (!ready) return;
    Promise.all([
      commit(uid, migration(docs.all)),
      addLists(uid, [HOME, DAILY].filter((n) => !lists.names.includes(n))),
      syncDaily(uid, docs.all),
    ]).catch(warn('Không cập nhật được sổ từ'));
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const words = useMemo(() => (docs ? toWords(docs.all) : null), [docs]);
  const names = lists?.names;
  const folders = useMemo(() => folderNames(names || [], words || []), [names, words]);

  // Script cũ (srs.js, vocab-game.js, badges.js, curriculum-personal.js) đọc dữ liệu qua hai biến này
  useEffect(() => {
    window.userVocabLists = folders;
    if (!words) return;
    window._allVocabData = words;
    window.SRS?.renderStudyHub();
  }, [folders, words]);

  return { uid, docs: docs?.all || [], words, lists: names || [], folders };
}
