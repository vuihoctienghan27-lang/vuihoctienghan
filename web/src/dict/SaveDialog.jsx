import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useKeydown } from '../shared/useKeydown.js';
import { folderNames, lessonsIn } from './logic.js';

// Chọn nơi lưu: thư mục → bài học. onCreate thêm thư mục/bài mới, onSave lưu từ.
export default function SaveDialog({ word, lists, onCreate, onSave, onClose }) {
  const [folder, setFolder] = useState(null);
  const [naming, setNaming] = useState(false);
  useKeydown((e) => { if (e.key === 'Escape') onClose(); });

  const create = async (name) => {
    const path = folder ? `${folder}/${name}` : name;
    await onCreate(path);
    setNaming(false);
    if (folder) onSave(path);
  };

  return createPortal(
    <div className="sv-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sv-box" role="dialog" aria-modal="true" aria-label="Lưu từ vựng">
        <button className="sv-close" aria-label="Đóng" onClick={onClose}>×</button>
        <h2>📁 Lưu từ vựng</h2>
        {folder ? (
          <div className="sv-head"><button className="sv-back" onClick={() => { setFolder(null); setNaming(false); }}>← Trở về</button><span>{`📁 ${folder}`}</span></div>
        ) : (
          <div className="sv-lead">Lưu "<b>{word}</b>" vào:</div>
        )}
        <div className="sv-list">
          {folder ? (
            <>
              <button className="sv-item here" onClick={() => onSave(folder)}>📂 Lưu vào thư mục này</button>
              {lessonsIn(lists, folder).map((l) => <button key={l} className="sv-item" onClick={() => onSave(l)}>{`📖 ${l.slice(folder.length + 1)}`}</button>)}
            </>
          ) : folderNames(lists).map((f) => <button key={f} className="sv-item" onClick={() => setFolder(f)}>{`📁 ${f}`}</button>)}
        </div>
        {naming
          ? <NameForm key={folder} onSubmit={create} />
          : <button className="sv-item new" onClick={() => setNaming(true)}>{folder ? '＋ Tạo bài học' : '＋ Tạo thư mục'}</button>}
      </div>
    </div>,
    document.body,
  );
}

function NameForm({ onSubmit }) {
  const [name, setName] = useState('');
  const [state, setState] = useState('idle');
  const submit = async (e) => {
    e.preventDefault();
    // "/" ngăn cách thư mục với bài học nên không dùng trong tên
    const clean = name.replaceAll('/', '-').trim();
    if (!clean || state === 'busy') return;
    setState('busy');
    try { await onSubmit(clean); } catch { setState('failed'); }
  };
  return (
    <form className="sv-form" onSubmit={submit}>
      <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Nhập tên..." aria-label="Tên" />
      <button disabled={!name.trim() || state === 'busy'}>Tạo</button>
      {state === 'failed' && <p role="alert">Không tạo được. Vui lòng thử lại.</p>}
    </form>
  );
}
