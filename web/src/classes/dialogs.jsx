import { useState } from 'react';
import { Dialog, fail, tell } from '../vocab/Dialog.jsx';
import { cleanCode, cleanName, codeError, destinations, lessonPath, parseDestination, shortName, stageOf, stagesOf } from './logic.js';
import { joinFolder } from './data.js';

export async function copyCode(code) {
  try { await navigator.clipboard.writeText(code); tell('success', 'Đã sao chép!', `Mã "${code}" đã được sao chép.`); } catch { window.prompt('Sao chép mã này:', code); }
}

// Biểu mẫu: khoá nút khi đang ghi; xong thì đóng, lỗi thì báo và giữ nguyên chữ đã nhập
function FormDialog({ title, action, onSubmit, onClose, children }) {
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await onSubmit(); onClose(); } catch (err) { setBusy(false); fail(err); }
  };
  return (
    <Dialog title={title} onClose={() => { if (!busy) onClose(); }}>
      <form className="vb-form" onSubmit={submit}>
        {children}
        <div className="vb-buttons">
          <button type="button" className="btn-edit" disabled={busy} onClick={onClose}>Hủy</button>
          <button className="btn-create-list" disabled={busy}>{busy ? 'Đang lưu...' : action}</button>
        </div>
      </form>
    </Dialog>
  );
}
const Name = ({ label, value, onChange, ...rest }) => (
  <label>{label}<input required pattern=".*\S.*" value={value} onInput={(e) => onChange(e.target.value)} {...rest} /></label>
);
const Code = ({ label, value, onChange, ...rest }) => <Name label={label} value={value} onChange={onChange} className="cl-code-input" autoComplete="off" autoCapitalize="characters" spellCheck={false} {...rest} />;
function validCode(raw) {
  const code = cleanCode(raw), error = codeError(code);
  if (error) throw new Error(error);
  return code;
}

// Hỏi một tên (đổi tên lớp, bài, giai đoạn; tạo giai đoạn)
export function NameDialog({ title, label, value = '', action = 'Lưu', placeholder, clean = (s) => s.trim(), onSave, onClose }) {
  const [name, setName] = useState(value);
  return (
    <FormDialog title={title} action={action} onClose={onClose} onSubmit={() => { const next = clean(name); return next === value ? null : onSave(next); }}>
      <Name autoFocus label={label} value={name} onChange={setName} placeholder={placeholder} />
    </FormDialog>
  );
}

export function ClassDialog({ title, action, name: startName = '', code: startCode = '', note, onSave, onClose }) {
  const [name, setName] = useState(startName);
  const [code, setCode] = useState(startCode);
  return (
    <FormDialog title={title} action={action} onClose={onClose} onSubmit={() => onSave(name.trim(), validCode(code))}>
      <Name autoFocus label="Tên thư mục / lớp học" value={name} onChange={setName} placeholder="Ví dụ: Lớp 1:1 - Lan (TOPIK II)" />
      <Code label="Mã Key Code (cho học viên nhập)" value={code} onChange={setCode} placeholder="Ví dụ: LAN-TOPIK2" />
      <p>{note}</p>
    </FormDialog>
  );
}

export function CodeDialog({ folder, onSave, onClose }) {
  const [code, setCode] = useState(folder.keyCode || '');
  return (
    <FormDialog title="Đổi Key Code" action="Lưu mã mới" onClose={onClose} onSubmit={() => { const next = validCode(code); return next === folder.keyCode ? null : onSave(next); }}>
      <Code autoFocus label="Học viên sẽ dùng mã mới này để mở khóa thư mục" value={code} onChange={setCode} />
    </FormDialog>
  );
}

// Học viên nhập mã. onJoin trả null nếu mã sai
// onJoined({ id, name }): sau khi mở khoá xong
export function JoinDialog({ user, onJoined, onClose }) {
  const [code, setCode] = useState('');
  const submit = async () => {
    const text = cleanCode(code);
    const found = !text.includes('/') && await joinFolder(user, text);
    if (!found) throw new Error(`Không tìm thấy thư mục nào có mã "${text}". Vui lòng kiểm tra lại với giáo viên!`);
    if (!found.already) window.confetti?.({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
    tell('success', found.already ? 'Bạn đã mở khóa thư mục này rồi' : '🎉 Mở khóa thành công!', found.name);
    onJoined(found);
  };
  return (
    <FormDialog title="🔑 Nhập Key Code Bài Học" action="Mở khóa 🔓" onClose={onClose} onSubmit={submit}>
      <p>Nhập mã do <b>giáo viên</b> cấp để mở khóa thư mục và toàn bộ bài học trong đó.</p>
      <Code autoFocus label="Mã Key Code" value={code} onChange={setCode} placeholder="VÍ DỤ: LAN-TOPIK2" />
    </FormDialog>
  );
}

export function LessonDialog({ folder, stage: startStage, onSave, onClose }) {
  const [stage, setStage] = useState(startStage);
  const [name, setName] = useState('');
  const stages = stagesOf(folder);
  return (
    <FormDialog title="Tạo Bài học mới" action="Tạo Bài học" onClose={onClose} onSubmit={() => onSave(lessonPath(stage, cleanName(name)))}>
      {stages.length > 0 && (
        <label>Giai đoạn<select value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">📁 Không thuộc giai đoạn nào</option>
          {stages.map((s) => <option key={s} value={s}>{`📂 ${s}`}</option>)}
        </select></label>
      )}
      <Name autoFocus label="Tên bài học" value={name} onChange={setName} placeholder="Ví dụ: Bài 1: Kinh tế & Xã hội..." />
    </FormDialog>
  );
}

// Sao chép / di chuyển bài sang giai đoạn hoặc lớp khác. onSave(idLớp, giai đoạn, tên bài đầy đủ)
export function TransferDialog({ folders, folder, lesson, move, onSave, onClose }) {
  const groups = destinations(folders, folder, lesson);
  const [to, setTo] = useState(groups[0]?.options[0].value);
  const [name, setName] = useState(shortName(folder, lesson));
  const verb = move ? 'Di chuyển' : 'Sao chép';
  if (!groups.length) return <Dialog title={`${verb} Bài học`} onClose={onClose}><p className="cl-note">Chưa có giai đoạn hay lớp nào khác để {verb.toLowerCase()} tới. Hãy tạo thêm giai đoạn hoặc lớp trước.</p></Dialog>;
  const target = parseDestination(to), stage = stageOf(folder, lesson);
  return (
    <FormDialog title={`${move ? '📦' : '📋'} ${verb} Bài học`} action={verb} onClose={onClose} onSubmit={() => onSave(target.folderId, target.stage, lessonPath(target.stage, cleanName(name)))}>
      <p>📖 <b>{shortName(folder, lesson)}</b><br />Đang ở: {stage ? `📂 ${stage}` : '📁 ngoài giai đoạn'}</p>
      <label>Chọn đích đến<select autoFocus value={to} onChange={(e) => setTo(e.target.value)}>
        {groups.map((g) => <optgroup key={g.label} label={g.label}>{g.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>)}
      </select></label>
      <Name label={`Tên bài học sau khi ${verb.toLowerCase()}`} value={name} onChange={setName} />
      <p>
        {move ? '⚠️ Từ vựng, ngữ pháp và bài tập sẽ được chuyển sang vị trí mới.' : '💡 Từ vựng, ngữ pháp và đề bài tập sẽ được chép sang vị trí mới.'}
        {move && target.folderId !== folder.id && ' Bài đã nộp của học viên lớp này không chuyển theo.'}
      </p>
    </FormDialog>
  );
}
