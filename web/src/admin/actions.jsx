// Các việc của trang soạn: hỏi người dùng, ghi Firestore, cập nhật màn hình
import * as data from './data.js';
import { alert, ask, askText, close, fail, loading, openForm, pickJson, success, toast } from './dialogs.jsx';
import { AssignForm, ClassForm, ConvertForm, CurriculumForm, GrammarForm, LessonForm, LibraryForm, PasteForm, PictureForm } from './forms.jsx';
import {
  blankItem, bytesOf, classesOf, classLessons, cleanLesson, editableLesson, exportData, exportName, insertUnit, itemId, MAX_LESSON_BYTES, moveUnit,
  newId, planExtra, planListening, planMedia, planned, plannedUnits, sortCurricula, sortFolders, updateUnit,
} from './logic.js';
import { addItems, currentCur, dropItem, editList, get, patchCur, patchItem, set, showLesson } from './store.js';

const library = () => (Array.isArray(window.GrammarLibrary) ? window.GrammarLibrary : []);
const unitsOf = (cur) => cur.units || [];

// Chạy một việc có ghi dữ liệu; lỗi thì báo và trả false
async function attempt(run, message) {
  try {
    if (message) loading(message);
    await run();
    return true;
  } catch (error) { fail(error); return false; }
}
// Rời bài đang soạn dở thì hỏi trước. Chỉ khi bài thật sự đóng lại (showLesson) thay đổi mới bị bỏ
async function mayLeave() {
  return !get().dirty || ask({ icon: 'warning', title: 'Bài học chưa lưu', body: 'Bỏ các thay đổi chưa lưu?', confirm: 'Bỏ thay đổi', cancel: 'Ở lại', danger: true });
}

// ---------- danh sách giáo trình
const loadFolders = async () => {
  try { set({ folders: sortFolders(await data.listFolders()) }); } catch (error) { console.warn('Không tải được danh sách lớp:', error); set({ folders: [] }); }
};
export async function loadCurricula(openId) {
  try {
    const [curricula] = await Promise.all([data.listCurricula(), loadFolders()]);
    set({ curricula: sortCurricula(curricula), loadError: '' });
    if (openId) { set({ curId: openId }); showLesson(null); }
  } catch (error) { set({ loadError: error.message }); }
}
export async function logout() {
  if (!(await mayLeave())) return;
  showLesson(null);
  window.firebase.auth().signOut();
}
export async function openCurriculum(id) {
  if (!(await mayLeave())) return;
  set({ curId: id });
  showLesson(null);
}
export async function createCurriculum() {
  if (!(await mayLeave())) return;
  const { value } = await openForm({ title: '📚 Giáo trình mới', confirmButtonText: 'Tạo', Form: CurriculumForm });
  if (!value) return;
  await attempt(async () => {
    const id = await data.createCurriculum(value);
    toast('Đã tạo giáo trình');
    await loadCurricula(id);
  });
}
export async function editCurriculum(cur) {
  const { value } = await openForm({ title: '✎ Thông tin giáo trình', confirmButtonText: 'Lưu', Form: CurriculumForm }, { cur });
  if (!value) return;
  await attempt(async () => {
    await data.updateInfo(cur.id, value);
    patchCur(cur.id, value);
    toast('Đã lưu');
  });
}
export async function deleteCurriculum(cur) {
  const typed = await askText({
    title: 'Xóa giáo trình?', danger: true, placeholder: cur.title, confirm: 'Xóa vĩnh viễn',
    body: <>Toàn bộ <b>{unitsOf(cur).length} bài</b> của <b>{cur.title}</b> sẽ bị xóa vĩnh viễn, không khôi phục được.<br />Các lớp đã nhập từ giáo trình này vẫn giữ bản sao của họ.<br /><br />Gõ lại tên giáo trình để xác nhận:</>,
    check: (text) => (text === cur.title.trim() ? '' : 'Tên chưa khớp'),
  });
  if (!typed) return;
  await attempt(async () => {
    await data.deleteCurriculum(cur.id);
    showLesson(null);
    set({ curId: null, notice: 'deleted' });
    close();
    await loadCurricula();
  }, 'Đang xóa…');
}
export async function assignClasses(cur) {
  const sync = window.CurriculumSync;
  if (!sync) return alert('Thiếu curriculum-sync.js', '', 'error');
  await loadFolders();
  const { folders } = get();
  if (!folders.length) return alert('Chưa có lớp nào', 'Hãy tạo lớp trong mục Lớp học trước.');
  const linked = classesOf(folders, cur.id);
  let picked;
  await openForm(
    { title: `👥 Gán “${cur.title}” cho lớp`, width: 640, Form: AssignForm, showConfirmButton: false, showCancelButton: false, showCloseButton: true },
    { cur, linked, others: folders.filter((f) => !linked.includes(f)), onPick: (act, folder) => { picked = { act, folder }; close(); } },
  );
  if (!picked) return;
  const { act, folder } = picked;
  if (act === 'import') await sync.importDialog(folder.id, cur.id);
  else if (act === 'sync') await sync.syncDialog(folder.id, cur.id);
  else await sync.unlinkDialog(folder.id, cur.id, folder.name || '');
  await loadFolders();
}

// ---------- giai đoạn và thứ tự bài
async function saveUnits(cur, units, restaged, extra) {
  await data.saveUnits(cur.id, units, restaged, extra);
  patchCur(cur.id, { units, ...extra });
}
let moving = false; // bấm ↑↓ liên tiếp khi lần trước chưa ghi xong thì bỏ qua, tránh ghi đè nhau
export async function moveLesson(cur, idx, step) {
  const next = moveUnit(unitsOf(cur), idx, step);
  if (!next || moving) return;
  moving = true;
  await attempt(() => saveUnits(cur, next.units, next.moved ? [next.moved] : []));
  moving = false;
}
const stageCheck = (cur, old) => (name) => (!name ? 'Nhập tên giai đoạn' : name !== old && (cur.stages || []).includes(name) ? 'Giai đoạn đã tồn tại' : '');
export async function createStage(cur) {
  const name = await askText({ title: '＋ Giai đoạn mới', placeholder: 'VD: Giai đoạn 1 — Bài 1–5', confirm: 'Thêm', check: stageCheck(cur) });
  if (!name) return;
  const stages = [...(cur.stages || []), name];
  await attempt(async () => { await data.updateInfo(cur.id, { stages }); patchCur(cur.id, { stages }); });
}
// Đổi tên giai đoạn, hoặc bỏ giai đoạn khi name = ''
async function restage(cur, old, name, message) {
  const units = unitsOf(cur).map((u) => (u.stage === old ? { ...u, stage: name } : u));
  const stages = name ? cur.stages.map((s) => (s === old ? name : s)) : cur.stages.filter((s) => s !== old);
  await attempt(async () => {
    await saveUnits(cur, units, units.filter((u, i) => u !== unitsOf(cur)[i]), { stages });
    close();
  }, message);
}
export async function renameStage(cur, old) {
  const name = await askText({ title: '✎ Đổi tên giai đoạn', value: old, confirm: 'Lưu', check: stageCheck(cur, old) });
  if (name && name !== old) await restage(cur, old, name, 'Đang đổi tên…');
}
export async function deleteStage(cur, name) {
  const n = unitsOf(cur).filter((u) => u.stage === name).length;
  const yes = await ask({
    title: `Xóa giai đoạn “${name}”?`, confirm: 'Xóa giai đoạn', danger: true,
    body: n ? `${n} bài trong giai đoạn này sẽ chuyển sang "Chưa phân giai đoạn" (không bị xóa).` : 'Giai đoạn đang trống.',
  });
  if (yes) await restage(cur, name, '', 'Đang xử lý…');
}

// ---------- bài học
export async function createLesson(cur, stage = '') {
  const { value } = await openForm({ title: '＋ Bài học mới', width: 480, confirmButtonText: 'Tạo & soạn', Form: LessonForm }, { stages: cur.stages, stage });
  if (!value) return;
  await attempt(async () => {
    const unit = { id: newId('l_'), ...value, wordCount: 0, grammarCount: 0 };
    const units = insertUnit(unitsOf(cur), unit);
    await data.createLesson(cur.id, unit, units);
    patchCur(cur.id, { units });
    await openLesson(cur.id, unit.id);
  });
}
export async function deleteLesson(cur, id) {
  const unit = unitsOf(cur).find((u) => u.id === id);
  if (!unit) return;
  const yes = await ask({
    icon: 'warning', title: `Xóa bài “${unit.title}”?`, confirm: 'Xóa vĩnh viễn', danger: true,
    body: `${unit.wordCount || 0} từ vựng và ${unit.grammarCount || 0} ngữ pháp của bài sẽ bị xóa vĩnh viễn, không khôi phục được.`,
  });
  if (!yes) return;
  await attempt(async () => {
    const units = unitsOf(cur).filter((u) => u.id !== id);
    await data.deleteLesson(cur.id, id, units);
    patchCur(cur.id, { units });
    if (get().lesson?.id === id) showLesson(null);
    toast('Đã xóa bài');
  });
}
let asked = 0; // bấm hai bài liên tiếp: chỉ bài bấm sau được mở
export async function openLesson(curId, id) {
  const turn = ++asked;
  const stale = () => turn !== asked || get().curId !== curId;
  await attempt(async () => {
    const lesson = await data.getLesson(curId, id);
    if (stale()) return;
    if (!lesson) { alert('Không tìm thấy bài', 'Bài học này không còn tồn tại.', 'warning'); return; }
    showLesson(editableLesson(id, lesson));
    loadPictures(curId, id);
  });
}
async function loadPictures(curId, id) {
  try {
    const media = await data.lessonMedia(curId, id);
    if (get().lesson?.id === id) set({ media });
  } catch (error) { console.warn('Không tải được ảnh của bài:', error); }
}
export async function closeLesson() { if (await mayLeave()) showLesson(null); }

export async function saveLesson(cur) {
  const { lesson, saving } = get();
  if (saving) return;
  const clean = cleanLesson(lesson);
  if (!clean.title) { alert('Thiếu tên bài', 'Vui lòng nhập tên bài.'); return; }
  const blank = clean.words.filter((w) => !w.meaning).length;
  if (blank && !(await ask({ title: `${blank} từ chưa có nghĩa`, body: 'Vẫn lưu?', confirm: 'Vẫn lưu', cancel: 'Quay lại sửa' }))) return;
  const version = lesson.version + 1;
  if (bytesOf({ ...clean, version }) > MAX_LESSON_BYTES) {
    alert('Bài quá lớn', 'Nội dung bài vượt giới hạn ~1MB của Firestore. Hãy tách bớt ngữ pháp sang bài khác.', 'error');
    return;
  }
  set({ saving: true });
  await attempt(async () => {
    const units = updateUnit(cur.units, lesson.id, clean);
    await data.saveLesson(cur.id, lesson.id, { ...clean, version }, units);
    patchCur(cur.id, { units });
    const now = get().lesson;
    if (now === lesson) set({ lesson: editableLesson(lesson.id, { ...clean, version }), dirty: false, rev: get().rev + 1 });
    else if (now?.id === lesson.id) set({ lesson: { ...now, version } }); // có gõ thêm trong lúc lưu: giữ lại, vẫn tính là chưa lưu
    toast('Đã lưu bài');
  });
  set({ saving: false });
}

// ---------- mục trong bài
export const addItem = (kind) => addItems(kind, [blankItem(kind, get().lesson[kind])]);
export async function removeItem(kind, key, question) {
  if (await ask({ title: question, confirm: 'Xóa', danger: true })) dropItem(kind, key);
}
export async function pasteWords() {
  const { value } = await openForm({ title: '📋 Dán danh sách từ vựng', width: 720, confirmButtonText: 'Thêm vào bài', Form: PasteForm }, { words: get().lesson.words });
  if (!value) return;
  addItems('words', value.map((x) => ({ id: itemId('words'), ...x })));
  toast(`Đã thêm ${value.length} từ — nhớ bấm Lưu bài`, 'info');
}
export async function pickGrammar() {
  if (!library().length) { alert('Không có thư viện', 'Không tải được grammar-library.js', 'error'); return; }
  const before = get().lesson.grammar.length;
  await openForm({ title: '📗 Thư viện ngữ pháp', width: 760, confirmButtonText: 'Xong', showCancelButton: false, Form: LibraryForm }, { library: library() });
  const added = get().lesson.grammar.length - before;
  if (added) toast(`Đã thêm ${added} ngữ pháp — nhớ bấm Lưu bài`, 'info');
}
export const librarySize = () => library().length;
export async function editGrammar(item) {
  const { value } = await openForm(
    { title: item ? '✎ Sửa ngữ pháp' : '✍️ Ngữ pháp tự soạn', width: 820, confirmButtonText: 'Xong', Form: GrammarForm },
    { item: item || blankItem('grammar') },
  );
  if (!value) return;
  if (item) patchItem('grammar', item._k, value); else addItems('grammar', [{ ...blankItem('grammar'), ...value }]);
}
const Preview = ({ html }) => (html ? <div className="gram-preview kr" dangerouslySetInnerHTML={{ __html: html }} /> : <i>(Chưa có nội dung)</i>); // HTML do giáo viên soạn
export const previewGrammar = (item) => openForm({ title: item.title, width: 820, showCancelButton: false, confirmButtonText: 'Đóng', Form: Preview }, { html: item.contentHtml });

// Ảnh được lưu ngay, không cần bấm Lưu bài
export async function editPicture(kind, item, label) {
  const { curId, lesson, media } = get();
  const id = item.id || itemId(kind);
  const current = media[id] || '';
  const result = await openForm(
    { title: `🖼 Ảnh: ${label}`, confirmButtonText: 'Lưu ảnh', showDenyButton: !!current, denyButtonText: 'Xóa ảnh', Form: PictureForm },
    { current, maxSide: kind === 'words' ? 300 : 720 },
  );
  if (!result.isConfirmed && !result.isDenied) return;
  const value = result.isConfirmed ? result.value : '';
  await attempt(async () => {
    await data.savePicture(curId, lesson.id, id, value);
    if (get().lesson?.id === lesson.id) {
      const { [id]: _, ...rest } = get().media;
      set({ media: value ? { ...rest, [id]: value } : rest });
      if (!item.id) patchItem(kind, item._k, { id });
    }
    close();
    toast(value ? 'Đã lưu ảnh' : 'Đã xóa ảnh');
  }, 'Đang lưu ảnh…');
}

// ---------- nhập / xuất
const Missed = ({ missed }) => (missed.length > 0 && <><br /><span className="hint">Không khớp, bỏ qua: {missed.join(', ')}</span></>);
const Replaced = ({ children }) => <><br /><span className="hint">{children}</span></>;
const noMatch = () => alert('Không khớp bài nào', 'Tên bài trong file không trùng với bài của giáo trình này.', 'warning');

export async function importPictures(cur) {
  const file = await pickJson((d) => d.format === 'vht-curriculum-media' && d.items, 'Đây không phải file ảnh giáo trình.');
  if (!file) return;
  let plan;
  if (!(await attempt(async () => { plan = planMedia(file.data.items, await data.listLessons(cur.id)); close(); }, 'Đang ghép ảnh với bài học…'))) return;
  const { byLesson, total, unmatched } = plan, lessons = Object.entries(byLesson);
  if (!total) { alert('Không khớp ảnh nào', 'ID trong file ảnh không trùng với từ / hội thoại của giáo trình này.', 'warning'); return; }
  const yes = await ask({
    title: 'Nhập ảnh minh họa?', confirm: 'Nhập',
    body: <><b>{total}</b> ảnh cho <b>{lessons.length}</b> bài{unmatched > 0 && <Replaced>{unmatched} ảnh không khớp sẽ bị bỏ qua</Replaced>}<Replaced>Ảnh cũ của các bài này sẽ được thay mới.</Replaced></>,
  });
  if (!yes) return;
  await attempt(async () => {
    for (const [id, items] of lessons) await data.replacePictures(cur.id, id, items, file.data.credits);
    success(`Đã nhập ${total} ảnh`);
  }, 'Đang lưu ảnh…');
}
async function savePlan(cur, plan, message, done) {
  await attempt(async () => {
    const units = plannedUnits(unitsOf(cur), plan);
    await data.savePlan(cur.id, plan, units);
    patchCur(cur.id, { units });
    for (const { id, set: parts, pics } of plan) {
      if (!parts.exercises) continue;
      loading('Đang lưu ảnh bài tập…');
      await data.replaceExercisePictures(cur.id, id, pics);
    }
    success(done);
  }, message);
}
export async function importListening(cur) {
  const file = await pickJson((d) => d.format === 'vht-curriculum-listening' && Array.isArray(d.lessons), 'Đây không phải file bài nghe giáo trình.');
  if (!file) return;
  const { plan, missed } = planListening(file.data, unitsOf(cur));
  if (!plan.length) { noMatch(); return; }
  const total = planned(plan, 'listening');
  const yes = await ask({
    title: 'Nhập bài nghe?', confirm: 'Nhập',
    body: <><b>{total}</b> bài nghe cho <b>{plan.length}</b> bài học<Missed missed={missed} /><Replaced>Bài nghe cũ của các bài này sẽ được thay mới.</Replaced></>,
  });
  if (yes) await savePlan(cur, plan, 'Đang lưu bài nghe…', `Đã nhập ${total} bài nghe`);
}
export async function importExtra(cur) {
  const file = await pickJson((d) => d.format === 'vht-curriculum-extra' && Array.isArray(d.lessons), 'Đây không phải file Đọc · Văn hóa · Phát âm · Bài tập.');
  if (!file) return;
  const { plan, missed } = planExtra(file.data, unitsOf(cur));
  if (!plan.length) { noMatch(); return; }
  const pictures = plan.reduce((n, x) => n + Object.keys(x.pics).length, 0);
  const yes = await ask({
    title: 'Nhập Đọc · Văn hóa · Phát âm · Bài tập?', confirm: 'Nhập',
    body: <><b>{plan.length}</b> bài: 📖 {planned(plan, 'reading')} bài đọc · 🏮 {planned(plan, 'culture')} mục văn hóa · 🗣 {planned(plan, 'pron')} mục phát âm · 📝 {planned(plan, 'exercises')} bài tập{pictures > 0 && ` (${pictures} ảnh)`}<Missed missed={missed} /><Replaced>Nội dung cũ của các phần này sẽ được thay mới.</Replaced></>,
  });
  if (yes) await savePlan(cur, plan, 'Đang lưu…', `Đã nhập cho ${plan.length} bài`);
}
export async function exportCurriculum(cur) {
  await attempt(async () => {
    const out = exportData(cur, await data.listLessons(cur.id), new Date().toISOString());
    const href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href, download: exportName(cur.title) }).click();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
    close();
  }, 'Đang xuất…');
}
export async function importCurriculum() {
  if (!(await mayLeave())) return;
  const file = await pickJson((d) => d.format === 'vht-curriculum' && Array.isArray(d.lessons) && d.curriculum, 'File này không phải file giáo trình xuất từ trang này.');
  if (!file) return;
  const { curriculum, lessons } = file.data;
  const yes = await ask({
    title: 'Nhập giáo trình?', confirm: 'Nhập',
    body: <><b>{curriculum.title}</b><br />{lessons.length} bài · {lessons.reduce((n, l) => n + (l.words || []).length, 0)} từ vựng<Replaced>Sẽ tạo thành một giáo trình mới (🔒 chưa gán cho lớp nào).</Replaced></>,
  });
  if (!yes) return;
  await attempt(async () => {
    const id = await data.createFromLessons({ ...curriculum, title: curriculum.title || file.name }, lessons, { keepStages: Array.isArray(curriculum.stages) ? curriculum.stages : [] });
    await loadCurricula(id);
    success('Đã nhập giáo trình');
  }, 'Đang nhập…');
}
export async function convertClass() {
  if (!(await mayLeave())) return;
  let folders, content;
  if (!(await attempt(async () => { folders = sortFolders((await data.listFolders()).filter((f) => f.lessons?.length)); close(); }, 'Đang tải danh sách lớp…'))) return;
  if (!folders.length) { alert('Chưa có lớp nào', 'Không có thư mục lớp 1:1 nào có bài học.'); return; }
  const { value: folderId } = await openForm({ title: '⭐ Chọn lớp 1:1 để chuyển', confirmButtonText: 'Tiếp tục', Form: ClassForm }, { folders });
  if (!folderId) return;
  const folder = folders.find((f) => f.id === folderId);
  if (!(await attempt(async () => { content = await data.folderContent(folderId); close(); }, 'Đang đọc nội dung lớp…'))) return;
  const { value } = await openForm(
    { title: `⭐ ${folder.name}`, width: 640, confirmButtonText: 'Tạo giáo trình', Form: ConvertForm },
    { name: folder.name, lessons: classLessons(folder, content.words, content.grammar, library()) },
  );
  if (!value) return;
  await attempt(async () => {
    const id = await data.createFromLessons(value, value.lessons, { source: { type: 'shared_folder', folderId, folderName: folder.name } });
    await loadCurricula(id);
    const total = (kind) => value.lessons.reduce((n, l) => n + l[kind].length, 0);
    alert('Đã tạo giáo trình!', `${value.lessons.length} bài · ${total('words')} từ vựng · ${total('grammar')} ngữ pháp`, 'success');
  }, 'Đang tạo giáo trình…');
}
