import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import GrammarContent, { loadLibrary } from '../shared/GrammarContent.jsx';
import { Dialog, fail, tell } from '../vocab/Dialog.jsx';
import { addGrammar } from './data.js';
import { grammarHtml } from './grammarHtml.js';
import { fromLibrary, libraryRows, searchLibrary } from './grammarLibrary.js';
import { GrammarEditor } from './GrammarEditors.jsx';
import './teacher.css';

const LEVELS = { 1: ['SC1', 'Sơ cấp 1', '#2563eb'], 2: ['SC2', 'Sơ cấp 2', '#0e7490'], 3: ['TC3', 'Trung cấp 3', '#c2410c'], 4: ['TC4', 'Trung cấp 4', '#dc2626'], 5: ['CC5', 'Cao cấp 5', '#7c3aed'], 6: ['CC6', 'Cao cấp 6', '#be185d'] };
const Level = ({ level }) => { const [short, name, color] = LEVELS[level] || ['?', 'Khác', '#475569']; return <span className="tx-level" style={{ color }}>{short} · {name}</span>; };

// Thư viện ngữ pháp dùng chung (grammar-library.js): xem, chèn từng mục hoặc nhiều mục vào bài
export default function Library({ items, folder, lesson, onClose }) {
  const [rows, setRows] = useState(null);
  const [level, setLevel] = useState(0);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState('both');
  const [picked, setPicked] = useState(null); // null = không ở chế độ chọn nhiều; Set các mục đã chọn
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { let live = true; loadLibrary().then(() => { if (live) setRows(libraryRows(window.GrammarLibrary || [])); }); return () => { live = false; }; }, []);
  const search = useDeferredValue(query);
  const shown = useMemo(() => searchLibrary(rows || [], { query: search, scope, level }), [rows, search, scope, level]);

  const insert = async (list) => {
    setBusy(true);
    try { await addGrammar(folder.id, lesson, list.map(fromLibrary), items); tell('success', '🎉 Đã chèn vào bài học!', list.length > 1 ? `Đã thêm ${list.length} ngữ pháp.` : list[0].korean); setBusy(false); return true; } catch (e) { fail(e); setBusy(false); return false; }
  };
  const insertPicked = async () => {
    const list = rows.filter((g) => picked.has(g));
    const { isConfirmed } = await window.Swal.fire({ titleText: `Chèn ${list.length} ngữ pháp?`, text: `Vào bài học "${lesson}".`, icon: 'question', showCancelButton: true, confirmButtonText: 'Đồng ý chèn', cancelButtonText: 'Hủy', confirmButtonColor: '#0e7490' });
    if (isConfirmed && await insert(list)) onClose();
  };
  const pick = (g) => setPicked((old) => { const next = new Set(old); if (!next.delete(g)) next.add(g); return next; });
  const all = shown.length > 0 && picked && shown.every((g) => picked.has(g));
  const pickAll = () => { const next = new Set(picked); shown.forEach((g) => (all ? next.delete(g) : next.add(g))); setPicked(next); };
  const back = () => { if (viewing) setViewing(null); else onClose(); };
  return (
    <>
      <Dialog title="🗂️ Thư viện Ngữ pháp Dùng chung" width={960} className="tx-lib" onClose={back}>
        <div className="tx-lib-tools">
          <input autoFocus type="search" aria-label="Tìm ngữ pháp" placeholder="🔍 Gõ tiêu đề ngữ pháp hoặc từ khóa..." value={query} onInput={(e) => setQuery(e.target.value)} />
          <select aria-label="Tìm trong" value={scope} onChange={(e) => setScope(e.target.value)}><option value="both">Tiêu đề + Nội dung</option><option value="title">Chỉ tiêu đề</option><option value="content">Chỉ nội dung</option></select>
          <button className="btn-edit" aria-pressed={Boolean(picked)} onClick={() => setPicked(picked ? null : new Set())}>{picked ? '✕ Thoát chọn nhiều' : '☑️ Chọn nhiều'}</button>
          <a className="btn-edit tx-link" href="/grammar/admin.html" target="_blank" rel="noreferrer">⚙️ Quản lý</a>
        </div>
        <div className="tq-filters">
          <button className={`tq-chip${level ? '' : ' on'}`} onClick={() => setLevel(0)}>Tất cả ({rows?.length ?? '…'})</button>
          {Object.entries(LEVELS).map(([n, [short]]) => <button key={n} className={`tq-chip${level === Number(n) ? ' on' : ''}`} onClick={() => setLevel(Number(n))}>{short} ({(rows || []).filter((g) => g.level === Number(n)).length})</button>)}
        </div>
        <div className="tx-lib-list">
          {!rows && <p className="vb-loading">⏳ Đang tải thư viện...</p>}
          {rows && !shown.length && <div className="cl-empty"><div className="cl-big">🔍</div><b>Không tìm thấy ngữ pháp phù hợp</b></div>}
          {shown.map((g) => (
            <div key={g.key} className={`tx-lib-card${picked?.has(g) ? ' is-picked' : ''}`}>
              <div><Level level={g.level} /></div>
              {picked ? <label><input type="checkbox" checked={picked.has(g)} onChange={() => pick(g)} /> <b>{g.korean}</b></label> : <b>{g.korean}</b>}
              <span>{g.vietnamese}</span>
              <small>{g.preview || 'Chưa có nội dung soạn sẵn'}</small>
              {!picked && <div className="tx-lib-go"><button className="btn-create-list tx-blue" onClick={() => setViewing(g)}>👁️ Xem &amp; Chèn</button><button className="btn-create-list tx-green" disabled={busy} onClick={() => insert([g])}>⚡ Chèn ngay</button></div>}
            </div>
          ))}
        </div>
        <div className="tx-lib-foot">
          <span className="tx-note" role="status">{picked?.size ? `Đã chọn ${picked.size} ngữ pháp` : `${shown.length} mục ngữ pháp`}</span>
          {picked && <><button className="btn-edit" onClick={pickAll}>{all ? '✖ Bỏ chọn tất cả' : '✅ Chọn tất cả'}</button><button className="btn-create-list tx-green" disabled={busy || !picked.size} onClick={insertPicked}>⚡ Chèn {picked.size} ngữ pháp</button></>}
        </div>
      </Dialog>
      {viewing && !editing && (
        <Dialog title={fromLibrary(viewing).title} width={900} className="cl-grammar-view" onClose={() => setViewing(null)}>
          <Level level={viewing.level} />
          <GrammarContent html={grammarHtml(fromLibrary(viewing))} title={viewing.korean} libId={viewing.id} />
          <div className="vb-buttons tx-view-go"><button className="btn-edit" onClick={() => setViewing(null)}>← Quay lại</button><button className="btn-edit" onClick={() => setEditing(fromLibrary(viewing))}>✏️ Chỉnh sửa rồi chèn</button><button className="btn-create-list" disabled={busy} onClick={async () => { if (await insert([viewing])) setViewing(null); }}>⚡ Chèn vào bài học</button></div>
        </Dialog>
      )}
      {editing && <GrammarEditor grammar={editing} {...{ items, folder, lesson }} onClose={() => { setEditing(null); setViewing(null); }} />}
    </>
  );
}
