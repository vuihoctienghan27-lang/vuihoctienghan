import { useEffect, useRef, useState } from 'react';
import EditorWindow, { leave } from '../shared/EditorWindow.jsx';
import GrammarContent from '../shared/GrammarContent.jsx';
import RichEditor from '../shared/RichEditor.jsx';
import { fail, tell } from '../vocab/Dialog.jsx';
import { rawIsCurrent } from './logic.js';
import { addGrammar, changeGrammar, readRawGrammar, replaceGrammar } from './data.js';
import { editableHtml } from './grammarHtml.js';
import { joinGrammar, parseGrammar } from './pasted.js';
import { GRAMMAR_PROMPT } from './prompts.js';
import { copyText } from './copy.js';
import './teacher.css';

const isEmpty = (area) => !area.textContent.trim() && !/<(img|table|iframe)\b/i.test(area.innerHTML);

// Thêm hoặc sửa một mục. grammar: mục đang sửa, hoặc { title, contentHtml } điền sẵn khi soạn từ thư viện (chưa có id)
export function GrammarEditor({ grammar, items, folder, lesson, onClose }) {
  const editor = useRef(null), heading = useRef(null);
  const editing = Boolean(grammar?.id);
  const [title, setTitle] = useState(grammar?.title || '');
  const [start] = useState(() => (grammar ? editableHtml(grammar) : ''));
  const [tab, setTab] = useState('edit');
  const [preview, setPreview] = useState('');
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = () => leave(changed, onClose);
  useEffect(() => { (grammar ? editor : heading).current.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (next) => { if (next === 'view') setPreview(editor.current.innerHTML); setTab(next); };
  const save = async () => {
    const next = { title: title.trim(), contentHtml: editor.current.innerHTML.trim() };
    if (!next.title) { tell('warning', 'Vui lòng nhập tiêu đề ngữ pháp!'); return; }
    if (isEmpty(editor.current)) { tell('warning', 'Vui lòng nhập nội dung giải thích ngữ pháp!'); return; }
    setBusy(true);
    try {
      if (editing) await changeGrammar(folder.id, grammar.id, next); else await addGrammar(folder.id, lesson, [{ ...next, libId: grammar?.libId }], items);
      onClose();
      tell('success', editing ? 'Đã cập nhật ngữ pháp!' : 'Đã thêm ngữ pháp vào bài học!');
    } catch (e) { fail(e); setBusy(false); }
  };
  const footer = <div className="gfm-buttons"><button onClick={close}>Hủy bỏ</button><button className="gfm-submit" disabled={busy} onClick={save}>{busy ? 'Đang lưu...' : '💾 Lưu ngữ pháp'}</button></div>;
  return (
    <EditorWindow badge={editing ? '✏️ SỬA NGỮ PHÁP' : '📘 THÊM NGỮ PHÁP'} name={lesson} folder={folder.name} tabs={[['edit', '✍️ Soạn thảo'], ['view', '👁️ Xem trước']]} tab={tab} onTab={change} onClose={close} footer={footer}>
      <label className="gfm-bar"><b>🏷️ Tiêu đề / Cấu trúc:</b><input ref={heading} value={title} placeholder="Nhập tiêu đề hoặc mẫu câu ngữ pháp..." autoComplete="off" onInput={(e) => { setTitle(e.target.value); setChanged(true); }} /></label>
      <RichEditor ref={editor} hidden={tab !== 'edit'} html={start} onChange={() => setChanged(true)} badge="💡 Ví dụ minh họa" placeholder="Soạn hoặc dán nội dung ngữ pháp tại đây..." />
      {tab === 'view' && <div className="gfm-preview-wrapper"><div className="gfm-preview-card"><h2>{title.trim() || 'Chưa nhập tiêu đề ngữ pháp'}</h2>{preview.trim() ? <GrammarContent html={preview} title={title} /> : <p>Chưa có nội dung.</p>}</div></div>}
    </EditorWindow>
  );
}

// ── Danh sách mục vừa tách ── mục: { key, title, contentHtml, libId? }
let last = 0;
const keyed = (items) => items.map((x) => ({ ...x, key: last += 1 }));

function Parts({ parts, onChange }) {
  const [open, setOpen] = useState(() => new Set());
  const set = (key, more) => onChange(parts.map((p) => (p.key === key ? { ...p, ...more } : p)));
  const toggle = (key) => { const next = new Set(open); if (!next.delete(key)) next.add(key); setOpen(next); };
  const merge = (i) => {
    const [joined] = keyed([{ ...parts[i - 1], contentHtml: `${parts[i - 1].contentHtml}<div style="margin-top:12px;padding-top:8px;border-top:1px dashed #cbd5e1;">${parts[i].contentHtml}</div>` }]);
    onChange([...parts.slice(0, i - 1), joined, ...parts.slice(i + 1)]);
    setOpen(new Set(open).add(joined.key));
  };
  const all = parts.length > 0 && parts.every((p) => open.has(p.key));
  return (
    <div className="gfm-under tx-parts">
      <div className="ex-mine-head"><b role="status">✨ Đã tách thành {parts.length} mục</b>{parts.length > 0 && <button type="button" onClick={() => setOpen(new Set(all ? [] : parts.map((p) => p.key)))}>{all ? '▴ Thu gọn tất cả' : '▾ Mở rộng tất cả'}</button>}</div>
      {parts.map((p, i) => (
        <div key={p.key} className="tx-part">
          <div className="tx-part-head">
            <button type="button" className="tx-part-name" aria-expanded={open.has(p.key)} onClick={() => toggle(p.key)}><span className="gfm-badge">MỤC {i + 1}</span> {p.title || `Ngữ pháp ${i + 1}`} {open.has(p.key) ? '▴' : '▾'}</button>
            {i > 0 && <button type="button" onClick={() => merge(i)}>🔗 Gộp lên mục {i}</button>}
            <button type="button" className="tx-red" onClick={() => onChange(parts.filter((x) => x !== p))}>✕ Xóa</button>
          </div>
          {open.has(p.key) && (
            <div className="tx-part-body">
              <label>🏷️ Tiêu đề<input value={p.title} onInput={(e) => set(p.key, { title: e.target.value })} /></label>
              <PartContent html={p.contentHtml} onChange={(contentHtml) => set(p.key, { contentHtml })} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
// Sửa thẳng vào nội dung; html chỉ gắn lúc mở
function PartContent({ html, onChange }) {
  const box = useRef(null);
  useEffect(() => { box.current.innerHTML = html; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} className="grammar-content tx-part-content" contentEditable suppressContentEditableWarning aria-label="Nội dung" onInput={() => onChange(box.current.innerHTML)} />;
}
const named = (parts) => parts.map((p, i) => ({ ...p, title: p.title.trim() || `Ngữ pháp ${i + 1}` }));

// ── Nhập nhanh ── dán JSON từ Gemini hoặc chữ từ Google Docs; danh sách bên dưới tách lại mỗi khi phần dán thay đổi
export function PasteGrammar({ items, folder, lesson, onClose }) {
  const editor = useRef(null), timer = useRef(0);
  const [parts, setParts] = useState(null);
  const [busy, setBusy] = useState(false);
  const close = () => leave(!isEmpty(editor.current), onClose);
  useEffect(() => { editor.current.focus(); return () => clearTimeout(timer.current); }, []);
  const parse = () => { clearTimeout(timer.current); timer.current = 0; const found = keyed(parseGrammar(editor.current.innerHTML, editor.current.innerText)); setParts(found); return found; };
  const later = () => { clearTimeout(timer.current); timer.current = setTimeout(parse, 400); };
  const save = async () => {
    const found = named(timer.current ? parse() : parts);
    if (!found.length) return;
    setBusy(true);
    try {
      await addGrammar(folder.id, lesson, found, items);
      onClose();
      tell('success', '🎉 Đã lưu ngữ pháp!', `Đã thêm ${found.length} mục vào bài học.`);
    } catch (e) { fail(e); setBusy(false); }
  };
  const footer = (
    <div className="gfm-buttons">
      <button className="gfm-restore" onClick={() => copyText(GRAMMAR_PROMPT, 'Đã sao chép prompt! Dán vào Gemini rồi điền danh sách ngữ pháp.')}>🤖 Copy Prompt Gemini</button>
      <button onClick={close}>Hủy</button>
      <button className="gfm-submit" disabled={busy || !parts?.length} onClick={save}>{busy ? 'Đang lưu...' : `💾 Lưu ${parts?.length || ''} mục vào bài`}</button>
    </div>
  );
  return (
    <EditorWindow badge="⚡ NHẬP NHANH" name={lesson} folder={folder.name} onClose={close} footer={footer}>
      <RichEditor ref={editor} html="" onChange={later} badge="💡 Ví dụ minh họa" placeholder="Dán JSON từ Gemini hoặc nội dung văn bản (Ctrl + V). Các mục được tách theo số 1, 2, 3... hoặc theo dòng ---">
        {parts && <Parts parts={parts} onChange={setParts} />}
      </RichEditor>
    </EditorWindow>
  );
}

// ── Bản tổng hợp ── sửa cả bài trong một khung rồi tách lại thành từng mục; lưu thì thay toàn bộ ngữ pháp của bài
export function CombinedEditor({ items, folder, lesson, onClose }) {
  const [start, setStart] = useState(null); // { html, parts }
  useEffect(() => {
    let live = true;
    const parts = items.map((g, i) => ({ title: g.title || `Ngữ pháp ${i + 1}`, contentHtml: editableHtml(g), libId: g.libId }));
    readRawGrammar(folder.id, lesson).catch(() => null).then((raw) => {
      if (!live) return;
      const box = document.createElement('div');
      box.innerHTML = raw?.contentHtml || '';
      setStart({ html: rawIsCurrent(raw, parseGrammar(box.innerHTML, box.innerText).length, items) ? raw.contentHtml : joinGrammar(parts), parts });
    });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return start && <Combined start={start} {...{ folder, lesson, onClose }} />;
}

function Combined({ start, folder, lesson, onClose }) {
  const editor = useRef(null);
  const [parts, setParts] = useState(() => keyed(start.parts)); // chưa sửa bài soạn thì giữ nguyên các mục đang có
  const [stale, setStale] = useState(false); // bài soạn đã đổi, chưa tách lại
  const [adjusted, setAdjusted] = useState(false); // đã sửa trong danh sách tách: bản gốc phải dựng lại từ danh sách
  const [changed, setChanged] = useState(false);
  const [tab, setTab] = useState('edit');
  const [busy, setBusy] = useState(false);
  const close = () => leave(changed, onClose);
  useEffect(() => { editor.current.focus(); }, []);
  const current = () => {
    if (!stale) return parts;
    const found = keyed(parseGrammar(editor.current.innerHTML, editor.current.innerText).map((p) => ({ ...p, libId: start.parts.find((x) => x.title === p.title)?.libId })));
    setParts(found);
    setStale(false);
    setAdjusted(false);
    return found;
  };
  const change = (next) => {
    if (next === 'parts') current();
    else if (adjusted) { editor.current.innerHTML = joinGrammar(named(parts)); setAdjusted(false); } // đưa phần vừa sửa ở danh sách về bài soạn
    setTab(next);
  };
  const save = async () => {
    const found = named(current());
    if (!found.length) { tell('warning', 'Nội dung bài học đang trống!'); return; }
    const { isConfirmed } = await window.Swal.fire({ titleText: 'Cập nhật lại bài học?', text: `Ngữ pháp đang có của bài "${lesson}" sẽ được thay bằng ${found.length} mục của bản này.`, icon: 'question', showCancelButton: true, confirmButtonText: 'Đồng ý cập nhật', cancelButtonText: 'Xem lại', confirmButtonColor: '#0284c7' });
    if (!isConfirmed) return;
    setBusy(true);
    try {
      await replaceGrammar(folder.id, lesson, found, adjusted ? joinGrammar(found) : editor.current.innerHTML);
      onClose();
      tell('success', '🎉 Đã cập nhật thành công!', `Bài học có ${found.length} mục ngữ pháp.`);
    } catch (e) { fail(e); setBusy(false); }
  };
  const footer = <div className="gfm-buttons"><button onClick={close}>Đóng</button><button className="gfm-submit" disabled={busy} onClick={save}>{busy ? 'Đang lưu...' : '💾 Lưu & Cập nhật bài học'}</button></div>;
  return (
    <EditorWindow badge="📑 BẢN TỔNG HỢP" name={lesson} folder={folder.name} tabs={[['edit', '✍️ Soạn thảo toàn bài'], ['parts', '🔍 Phân tách danh sách']]} tab={tab} onTab={change} onClose={close} footer={footer}>
      <RichEditor ref={editor} hidden={tab !== 'edit'} html={start.html} onChange={() => { setStale(true); setChanged(true); }} badge="💡 Ví dụ minh họa" placeholder="Soạn hoặc dán toàn bộ bài học ngữ pháp tại đây. Ngăn các mục bằng dòng --- hoặc đánh số 1, 2, 3..." />
      {tab === 'parts' && <div className="gfm-preview-wrapper"><Parts parts={parts} onChange={(next) => { setParts(next); setAdjusted(true); setChanged(true); }} /></div>}
    </EditorWindow>
  );
}
