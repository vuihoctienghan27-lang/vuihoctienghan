import { useEffect, useState } from 'react';
import { fieldValue, userDoc } from '../shared/firebase.js';

const EMPTY = { saved: new Set(), lists: null, names: [] };

// Sổ từ của người dùng: mã các từ đã lưu + danh sách thư mục.
// Ghi kèm ra window vì hover-lookup.js (tra từ khi rê chuột) đọc cùng hai biến này.
export function useVocabulary(uid) {
  const [state, setState] = useState(EMPTY);
  useEffect(() => {
    setState(EMPTY);
    window.savedVocabSet = new Set();
    if (!uid) return undefined;
    const warn = (e) => console.warn('[Từ điển] Không đọc được sổ từ:', e && e.message);
    const stopWords = userDoc(uid).collection('vocabulary').onSnapshot((snap) => {
      const saved = new Set();
      const names = new Set();
      snap.forEach((d) => { saved.add(d.id); const name = d.data().listName; if (name) names.add(name); });
      window.savedVocabSet = new Set(saved);
      setState((s) => ({ ...s, saved, names: [...names] }));
    }, warn);
    const stopLists = userDoc(uid).onSnapshot((doc) => {
      const lists = (doc.exists && doc.data().vocabLists) || [];
      window.userVocabLists = [...lists];
      setState((s) => ({ ...s, lists }));
    }, warn);
    return () => { stopWords(); stopLists(); };
  }, [uid]);
  return { saved: state.saved, lists: [...new Set([...(state.lists || []), ...state.names])] };
}

// arrayUnion: chỉ thêm tên mới, không bao giờ ghi đè danh sách thư mục đang có
export const addList = (uid, name) => userDoc(uid).set({ vocabLists: fieldValue().arrayUnion(name) }, { merge: true });

export function saveWord(uid, key, { word, meaning, listName, example }) {
  return userDoc(uid).collection('vocabulary').doc(key).set({
    word, meaning, listName, status: 0, savedAt: fieldValue().serverTimestamp(), ...(example && { examples: [example] }),
  });
}

// Bản lưu đời cũ dùng chính từ đó làm mã → xoá cả hai
export function removeWord(uid, key, word) {
  const words = userDoc(uid).collection('vocabulary');
  return Promise.all([words.doc(key).delete(), words.doc(word).delete()]);
}
