import { useState } from 'react';
import { Dialog, fail } from './Dialog.jsx';
import { cleanName, folderOf, lessonName, parsePairs } from './logic.js';

// Chạy việc ghi: khoá nút khi đang ghi, lỗi thì báo và để nguyên cửa sổ
function useSubmit(action) {
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await action(); } catch (err) { fail(err); }
    setBusy(false);
  };
  return [busy, submit];
}

function Buttons({ busy, label, onClose }) {
  return (
    <div className="vb-buttons">
      <button type="button" className="btn-edit" onClick={onClose}>Hủy</button>
      <button className="btn-create-list" disabled={busy}>{busy ? 'Đang lưu...' : label}</button>
    </div>
  );
}

export function NewLessonDialog({ folder, folders, onCreate, onClose }) {
  const [where, setWhere] = useState(folder || folders[0]);
  const [name, setName] = useState('');
  const [busy, submit] = useSubmit(() => onCreate(`${where}/${cleanName(name)}`));
  return (
    <Dialog title={folder ? `Tạo Bài học trong "${folder}"` : 'Tạo Bài học mới'} onClose={onClose}>
      <form className="vb-form" onSubmit={submit}>
        <label>Thư mục<select value={where} onChange={(e) => setWhere(e.target.value)}>{folders.map((f) => <option key={f} value={f}>{`📁 ${f}`}</option>)}</select></label>
        <label>Tên Bài học<input autoFocus required pattern=".*\S.*" value={name} onInput={(e) => setName(e.target.value)} placeholder="Tên Bài học..." /></label>
        <Buttons busy={busy} label="Tạo" onClose={onClose} />
      </form>
    </Dialog>
  );
}

// Chuyển bài học sang thư mục khác, hoặc chuyển từ sang bài khác
export function MoveDialog({ title, options, onMove, onClose }) {
  const [target, setTarget] = useState(options[0]?.value);
  const [busy, submit] = useSubmit(() => onMove(target));
  return (
    <Dialog title={title} onClose={onClose}>
      <form className="vb-form" onSubmit={submit}>
        <label>Chuyển đến<select autoFocus value={target} onChange={(e) => setTarget(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <Buttons busy={busy} label="Chuyển" onClose={onClose} />
      </form>
    </Dialog>
  );
}
export const lessonOption = (path) => ({ value: path, label: `📖 ${lessonName(path)} (📁 ${folderOf(path)})` });
export const folderOption = (name) => ({ value: name, label: `📁 ${name}` });

export function BulkDialog({ onImport, onClose }) {
  const [text, setText] = useState('');
  const pairs = parsePairs(text);
  const [busy, submit] = useSubmit(async () => {
    if (!pairs.length) throw new Error('Không tìm thấy từ hợp lệ! Định dạng: từ:nghĩa');
    await onImport(pairs);
  });
  return (
    <Dialog title="📋 Nhập từ hàng loạt" width={550} onClose={onClose}>
      <form className="vb-form" onSubmit={submit}>
        <p>Mỗi dòng 1 từ, cách nghĩa bằng dấu <b>:</b><br /><code>가다:đi</code> <code>살다:sống</code></p>
        <textarea autoFocus aria-label="Danh sách từ" value={text} onInput={(e) => setText(e.target.value)} placeholder={'가다:đi\n먹다:ăn\n살다:sống'} />
        <Buttons busy={busy} label={pairs.length ? `📥 Tạo ${pairs.length} từ` : '📥 Tạo tất cả'} onClose={onClose} />
      </form>
    </Dialog>
  );
}

const GAMES = [
  { id: 'bansung', icon: '🎯', label: 'Bắn từ vựng', from: '#f59e0b', to: '#d97706' },
  { id: 'mugonghwa', icon: '🌺', label: 'Hoa dâm bụt', from: '#ec4899', to: '#db2777' },
  { id: 'froggame', icon: '🐸', label: 'Ếch săn từ vựng', from: '#22c55e', to: '#16a34a' },
  { id: 'starship', icon: '🚀', label: 'Phi thuyền vũ trụ', from: '#6366f1', to: '#4f46e5' },
];

export function GameDialog({ onClose }) {
  return (
    <Dialog title="🎮 Chọn trò chơi" width={380} onClose={onClose}>
      <div className="vb-games">
        {GAMES.map((g) => (
          <button key={g.id} style={{ background: `linear-gradient(135deg,${g.from},${g.to})` }} onClick={() => { onClose(); window.startStudy(g.id); }}><span>{g.icon}</span>{g.label}</button>
        ))}
      </div>
    </Dialog>
  );
}
