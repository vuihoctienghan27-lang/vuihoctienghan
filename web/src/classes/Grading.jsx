import { useEffect, useRef, useState } from 'react';
import EditorWindow, { leave } from '../shared/EditorWindow.jsx';
import RichEditor from '../shared/RichEditor.jsx';
import { cleanHtml } from '../shared/cleanHtml.js';
import { fail, tell } from '../vocab/Dialog.jsx';
import { millis, studentName } from './logic.js';
import { saveGrade } from './data.js';
import { correct } from './corrections.js';
import { textHtml } from './Worksheet.jsx';

const SCORES = ['10/10', '9.5', '9/10', '8.5', '8/10', 'Đạt', 'Cần sửa'];
const TOOLS = [
  ['delete', '❌ Xóa bỏ (Gạch đỏ)', 'Bôi đen từ thừa hoặc sai để gạch đỏ'],
  ['replace', '✏️ Đề xuất sửa (Tô xanh)', 'Bôi đen từ sai rồi nhập từ đúng'],
  ['insert', '➕ Chèn từ', 'Chèn từ còn thiếu vào chỗ con trỏ'],
  ['comment', '💬 Nhận xét', 'Thêm ghi chú vào chỗ con trỏ'],
  ['clear', '↩️ Xóa sửa', 'Trả chỗ đã sửa về chữ học viên viết'],
];
const NEEDS_WORDS = { delete: 'Hãy bôi đen từ thừa cần gạch bỏ!', replace: 'Hãy bôi đen từ hoặc câu viết sai cần thay!' };

// Học viên nộp lại sau khi đã chấm: bản sửa cũ vẫn còn trong bài nộp, nên chỉ mở bản sửa khi bài đang ở trạng thái đã chấm
const workOf = (s) => (s.status === 'graded' && s.correctedHtml) || s.studentWorksheetHtml || s.correctedHtml || textHtml(s.originalText);

// Cửa sổ chấm một bài viết. submission cập nhật ngay khi học viên nộp lại
export default function Grading({ submission, time, folder, exId, onClose }) {
  const editor = useRef(null);
  const [opened] = useState(submission); // bản đang chấm
  const [score, setScore] = useState(submission.score || '');
  const [feedback, setFeedback] = useState(submission.teacherFeedback || '');
  const [changed, setChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null); // đang nhập chữ cho công cụ: { type, range, words }
  const touch = () => setChanged(true);
  const close = () => leave(changed, onClose);

  const use = (type, getRange) => {
    const range = getRange();
    if (!range) { tell('info', 'Hãy bấm vào bài làm hoặc bôi đen chỗ cần sửa trước!'); return; }
    const words = range.toString().trim();
    if (NEEDS_WORDS[type] && !words) { tell('info', NEEDS_WORDS[type]); return; }
    if (type === 'delete' || type === 'clear') { setPending(null); if (correct(type, range)) touch(); return; }
    setPending({ type, range: range.cloneRange(), words });
  };
  const apply = (text) => { correct(pending.type, pending.range, text); setPending(null); touch(); };

  const save = async () => {
    if (millis(submission.submittedAt) !== millis(opened.submittedAt)) {
      const { isConfirmed } = await window.Swal.fire({ title: 'Học viên vừa nộp bản mới', text: 'Bạn đang chấm bản cũ. Đóng cửa sổ rồi mở lại để chấm bản mới, hoặc vẫn gửi kết quả của bản cũ.', icon: 'warning', showCancelButton: true, confirmButtonText: 'Vẫn gửi', cancelButtonText: 'Xem lại', confirmButtonColor: '#b45309' });
      if (!isConfirmed) return;
    }
    setBusy(true);
    try {
      await saveGrade(folder.id, exId, submission.id, { correctedHtml: editor.current.innerHTML, score: score.trim(), teacherFeedback: feedback.trim() });
      onClose();
      tell('success', '🎉 Đã chấm bài thành công!', 'Kết quả và các chỗ sửa đã được gửi đến học viên.');
    } catch (e) { fail(e); setBusy(false); }
  };

  const tools = (getRange) => (
    <>
      <div className="gfm-bar" role="toolbar" aria-label="Sửa lỗi"><b>🛠️ Sửa lỗi:</b>{TOOLS.map(([type, label, title]) => <button key={type} type="button" className={`tx-${type}`} title={title} onMouseDown={(e) => e.preventDefault()} onClick={() => use(type, getRange)}>{label}</button>)}</div>
      {pending && <Correction key={pending.type + pending.words} {...pending} onApply={apply} onCancel={() => setPending(null)} />}
    </>
  );
  const footer = <div className="gfm-buttons"><button onClick={close}>Đóng</button><button className="gfm-submit" disabled={busy} onClick={save}>{busy ? 'Đang lưu...' : '💾 Hoàn tất & Gửi kết quả'}</button></div>;
  return (
    <EditorWindow badge="✍️ CHẤM BÀI" name={`${studentName(submission)} · ${time}`} folder={folder.name} onClose={close} onEscape={pending ? () => setPending(null) : close} footer={footer}>
      <RichEditor ref={editor} html={cleanHtml(workOf(opened))} onChange={touch} badge="💡 Ví dụ sửa mẫu / Cấu trúc chuẩn" tools={tools}>
        <div className="gfm-under tx-grade">
          <div>
            <label>🎯 Điểm số / Xếp loại<input value={score} placeholder="VD: 10/10, 9.5, Đạt..." onInput={(e) => { setScore(e.target.value); touch(); }} /></label>
            <div className="tx-scores">{SCORES.map((s) => <button key={s} type="button" onClick={() => { setScore(s); touch(); }}>{s}</button>)}</div>
          </div>
          <label>💬 Lời nhận xét của giáo viên<textarea value={feedback} placeholder="Nhận xét về ngữ pháp, chính tả, từ vựng và lời động viên học viên..." onInput={(e) => { setFeedback(e.target.value); touch(); }} /></label>
        </div>
      </RichEditor>
    </EditorWindow>
  );
}

function Correction({ type, words, onApply, onCancel }) {
  const [text, setText] = useState('');
  const input = useRef(null);
  useEffect(() => { input.current.focus(); }, []);
  const apply = () => { if (text.trim()) onApply(text.trim()); else input.current.focus(); };
  return (
    <div className="gfm-bar tx-pending">
      <span>{type === 'replace' ? <>✍️ Thay cho <del className="doc-strike">{words}</del>:</> : type === 'insert' ? '➕ Chèn từ còn thiếu:' : `💬 Ghi chú ${words ? `cho "${words}"` : 'tại vị trí này'}:`}</span>
      <input ref={input} aria-label="Nội dung sửa" value={text} onInput={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); apply(); } }} placeholder="Nhập rồi bấm Enter..." />
      <button type="button" onClick={apply}>Áp dụng</button><button type="button" onClick={onCancel}>✕ Hủy</button>
    </div>
  );
}
