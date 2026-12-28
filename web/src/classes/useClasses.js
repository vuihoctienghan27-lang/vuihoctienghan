import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { db, userDoc } from '../shared/firebase.js';
import { allows, countWords, newestFirst, searchOf, viewOf } from './logic.js';
import { exerciseRef, folderRef, readDeadlines, readWords, syncKeys, TEACHER_EMAIL } from './data.js';

const warn = (what) => (e) => console.warn(`[Lớp học] ${what}:`, e?.message);

// ── Đang xem lớp / giai đoạn nào: nằm trên địa chỉ trang, nên nút Back của điện thoại dùng được ──
const subscribe = (notify) => { window.addEventListener('popstate', notify); return () => window.removeEventListener('popstate', notify); };
export function useView() {
  const search = useSyncExternalStore(subscribe, () => window.location.search);
  return useMemo(() => viewOf(search), [search]);
}
export function go(view, replace = false) {
  window.history[replace ? 'replaceState' : 'pushState'](null, '', window.location.pathname + searchOf(view));
  window.dispatchEvent(new PopStateEvent('popstate'));
}

export function useUser() {
  const [user, setUser] = useState(undefined);
  useEffect(() => window.auth.onAuthStateChanged(setUser), []);
  return user;
}
export const isTeacher = (user) => user?.email?.toLowerCase() === TEACHER_EMAIL;

// Danh sách lớp, cập nhật ngay khi có thay đổi. null = đang tải
export function useFolders(user) {
  const [folders, setFolders] = useState(null);
  const teacher = isTeacher(user), uid = user?.uid;

  useEffect(() => {
    if (!uid || !teacher) return undefined;
    return db().collection('shared_folders').where('ownerEmail', '==', TEACHER_EMAIL).onSnapshot((snap) => {
      setFolders(newestFirst(snap.docs.map((d) => ({ ...d.data(), id: d.id }))));
      if (!snap.metadata.hasPendingWrites && !snap.metadata.fromCache) syncKeys().catch(warn('Không đồng bộ được folder_keys'));
    }, warn('Không đọc được danh sách lớp'));
  }, [uid, teacher]);

  const [joined, setJoined] = useState(null); // id các lớp học viên đã mở khoá, nối bằng '|'
  useEffect(() => {
    if (!uid || teacher) return undefined;
    return userDoc(uid).onSnapshot((doc) => setJoined(((doc.exists && doc.data().unlockedSharedFolders) || []).join('|')), warn('Không đọc được tài khoản'));
  }, [uid, teacher]);

  useEffect(() => {
    if (joined === null) return undefined;
    const ids = joined ? joined.split('|') : [];
    const found = new Map(); // id → lớp kèm access của học viên, null nếu lớp đã xoá hoặc không còn quyền xem
    const update = (id, folder) => { found.set(id, folder); if (found.size === ids.length) setFolders(ids.map((i) => found.get(i)).filter(Boolean)); };
    if (!ids.length) setFolders([]);
    const stops = ids.map((id) => watchFolder(id, uid, (folder) => update(id, folder)));
    return () => stops.forEach((stop) => stop());
  }, [joined, uid]);

  return folders;
}

// Lớp của học viên. Theo dõi bản ghi ghi danh trước: có thì mới đọc được lớp, và biết ngay khi giáo viên đổi quyền, xoá hoặc cho vào lại
function watchFolder(id, uid, onChange) {
  let stop = null, folder = null, access = null;
  const close = () => { stop?.(); stop = null; folder = null; };
  const gone = (e) => { if (e) warn(`Không đọc được lớp ${id}`)(e); close(); onChange(null); };
  const tell = () => { if (folder) onChange({ ...folder, access }); };
  const stopMe = folderRef(id).collection('students').doc(uid).onSnapshot((me) => {
    if (!me.exists) { gone(); return; }
    const next = me.data().access || null, same = JSON.stringify(next) === JSON.stringify(access);
    access = next;
    if (!stop) stop = folderRef(id).onSnapshot((d) => { if (!d.exists) { onChange(null); return; } folder = { ...d.data(), id }; tell(); }, gone);
    else if (!same) tell();
  }, gone);
  return () => { stopMe(); close(); };
}

// Hạn nộp: học viên xem mọi lớp (dải "Bài tập cần làm"), giáo viên chỉ lớp đang mở. → { idLớp: { bài: hạn } }
// Đang ở trong buổi học (inLesson) thì chưa đọc; trở ra mới đọc lại, nên bài vừa làm xong được đánh dấu ngay
export function useDeadlines(folders, user, openId, inLesson) {
  const [all, setAll] = useState({});
  const ids = isTeacher(user) ? openId : (folders || []).filter((f) => allows(f, 'exercise')).map((f) => f.id).join('|');
  const uid = isTeacher(user) ? null : user?.uid;
  useEffect(() => {
    if (!ids || inLesson) return undefined;
    let live = true;
    for (const id of ids.split('|')) readDeadlines(id, uid).then((d) => { if (live) setAll((old) => ({ ...old, [id]: d })); }, warn('Không tải được hạn nộp'));
    return () => { live = false; };
  }, [ids, uid, inLesson]);
  return all;
}

// Số từ của từng bài. undefined = đang đếm, null = không đếm được
export function useWordCounts(folder) {
  const [result, setResult] = useState({});
  const { id } = folder;
  const version = `${id}|${folder.updatedAt?.toMillis?.() || 0}`, visible = allows(folder, 'words');
  useEffect(() => {
    let live = true;
    const keep = (counts) => { if (live) setResult({ id, counts }); };
    if (!visible) { keep(null); return undefined; }
    readWords(id).then((words) => keep(countWords(words)), (e) => { warn('Không đếm được từ')(e); keep(null); });
    return () => { live = false; };
  }, [id, version, visible]);
  return result.id === id ? result.counts : undefined;
}

const listDocs = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
const NONE = { items: [] };
// Từ vựng ('words') hoặc ngữ pháp ('grammar') của một bài, cập nhật ngay. { items: null } = đang tải. visible = false: học viên không được xem phần này
export function useLessonDocs(folderId, part, lesson, visible) {
  const [state, setState] = useState({ items: null });
  useEffect(() => (visible ? folderRef(folderId).collection(part).where('listName', '==', lesson)
    .onSnapshot((snap) => setState({ items: listDocs(snap) }), (error) => { warn(`Không đọc được ${part}`)(error); setState({ items: null, error }); }) : undefined), [folderId, part, lesson, visible]);
  return visible ? state : NONE;
}

// Một tài liệu, cập nhật ngay. data: undefined = đang tải, null = không có
function useDoc(ref, name) {
  const [state, setState] = useState({ data: undefined });
  const { path } = ref || {};
  useEffect(() => {
    if (!path) return undefined;
    return db().doc(path).onSnapshot((doc) => setState({ data: doc.exists ? doc.data() : null }), (error) => { warn(`Không đọc được ${name}`)(error); setState({ data: undefined, error }); });
  }, [path, name]);
  return state;
}
export const useExercise = (folderId, exId, visible) => useDoc(visible && exerciseRef(folderId, exId), 'đề bài tập');
// Bài đã nộp của học viên. undefined = đang tải, null = chưa nộp
export function useSubmission(folderId, exId, uid) {
  const { data, error } = useDoc(exerciseRef(folderId, exId).collection('submissions').doc(uid), 'bài đã nộp');
  return error ? null : data;
}

// Bài học viên đã nộp ('submissions') hoặc đang làm ('quiz_attempts'), cho giáo viên. null = đang tải
export function useStudentWork(folderId, exId, part) {
  const [docs, setDocs] = useState(null);
  useEffect(() => exerciseRef(folderId, exId).collection(part)
    .onSnapshot((snap) => setDocs(listDocs(snap)), (e) => { warn(`Không đọc được ${part}`)(e); setDocs([]); }), [folderId, exId, part]);
  return docs;
}

// Mức ghi nhớ của người đang xem: { wordId: 0..3 }
export function useStatuses(uid, folderId) {
  const [statuses, setStatuses] = useState({});
  useEffect(() => userDoc(uid).collection('shared_progress').where('folderId', '==', folderId)
    .onSnapshot((snap) => setStatuses(Object.fromEntries(listDocs(snap).map((d) => [d.wordId, d.status]))), warn('Không đọc được mức ghi nhớ')), [uid, folderId]);
  return statuses;
}

// Từ điển (hơn 20 MB) chỉ để gợi ý nghĩa và câu ví dụ khi giáo viên thêm từ
let dictionary = false;
export function loadDictionary() {
  if (dictionary) return;
  dictionary = true;
  const full = `vocab-dictionary-full${localStorage.getItem('uiLang') === 'id' ? '.id' : ''}`;
  for (const name of ['vocab-daily', 'vocab-dictionary', full]) {
    const s = document.createElement('script');
    s.src = `/assets/js/${name}.js`;
    document.head.appendChild(s);
  }
}
