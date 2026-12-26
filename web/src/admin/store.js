// Trạng thái chung của trang soạn. Các hộp thoại nằm ở cây React riêng nên cũng đọc từ đây.
import { useSyncExternalStore } from 'react';
import { keyed } from './logic.js';

let state = {
  curricula: null, folders: [], loadError: '', curId: null, notice: '',
  lesson: null, media: {}, dirty: false, saving: false, tab: 'words',
  rev: 0, // tăng sau mỗi lần lưu, để các ô soạn thảo vẽ lại theo bản đã dọn
};
const listeners = new Set();
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export const get = () => state;
export function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}
export const useStore = () => useSyncExternalStore(subscribe, get);
export const currentCur = ({ curricula, curId } = state) => curricula?.find((c) => c.id === curId);
export const patchCur = (id, patch) => set({ curricula: state.curricula.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
export const showLesson = (lesson) => set({ lesson, media: {}, dirty: false, notice: '' });

// ---------- sửa bài đang mở (chỉ trong máy, bấm Lưu bài mới ghi)
export const editLesson = (patch) => set({ lesson: { ...state.lesson, ...patch }, dirty: true });
export const editList = (kind, change) => editLesson({ [kind]: change(state.lesson[kind]) });
export const patchItem = (kind, key, patch) => editList(kind, (list) => list.map((x) => (x._k === key ? { ...x, ...patch } : x)));
export const addItems = (kind, items) => editList(kind, (list) => [...list, ...items.map(keyed)]);
export const dropItem = (kind, key) => editList(kind, (list) => list.filter((x) => x._k !== key));
