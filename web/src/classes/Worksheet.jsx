import { useEffect, useRef, useState } from 'react';
import EditorWindow from '../shared/EditorWindow.jsx';
import RichEditor from '../shared/RichEditor.jsx';
import { fail, tell } from '../vocab/Dialog.jsx';
import { submitWork } from './data.js';
import { draftKey } from './quizAttempt.js';

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export const textHtml = (text) => (text || '').split('\n').map((line) => `<p>${line.trim() ? escape(line) : '<br>'}</p>`).join('');
const confirm = (options) => window.Swal.fire({ showCancelButton: true, confirmButtonColor: '#0284c7', ...options }).then((r) => r.isConfirmed);

// Cửa sổ lớn để học viên làm bài viết: gõ thẳng vào đề, tự lưu nháp trên máy, nộp cho giáo viên chấm
export default function Worksheet({ promptHtml, submission, folder, exId, lesson, user, onClose }) {
  const key = draftKey(folder.id, exId);
  const editor = useRef(null);
  const [start] = useState(() => localStorage.getItem(key)?.trim() || submission?.studentWorksheetHtml || (submission?.originalText ? textHtml(submission.originalText) : promptHtml));
  const [tab, setTab] = useState('work');
  const [sending, setSending] = useState(false);

  useEffect(() => { editor.current.focus(); }, []);

  const keepDraft = () => { try { localStorage.setItem(key, editor.current.innerHTML); } catch { /* máy hết chỗ lưu nháp */ } };
  const restore = async () => {
    if (!await confirm({ title: 'Khôi phục lại đề gốc?', text: 'Toàn bộ bài làm hiện tại trong khung này sẽ được thay bằng đề bài gốc ban đầu của Giáo viên.', icon: 'warning', confirmButtonText: 'Khôi phục', cancelButtonText: 'Hủy' })) return;
    editor.current.innerHTML = promptHtml;
    localStorage.removeItem(key);
    tell('success', 'Đã khôi phục đề gốc!');
  };
  const submit = async () => {
    if (sending) return;
    const html = editor.current.innerHTML.trim();
    setTab('work');
    if (!html) { tell('warning', 'Chưa có nội dung', 'Vui lòng làm bài tập trước khi nộp!'); return; }
    if (!await confirm({ title: 'Nộp bài tập?', text: 'Toàn bộ bài làm của bạn sẽ được gửi đến Giáo viên để chấm và sửa từng lỗi sai.', icon: 'question', confirmButtonText: 'Nộp ngay', cancelButtonText: 'Xem lại' })) return;
    setSending(true);
    try {
      await submitWork(user, folder.id, exId, html, editor.current.innerText.trim());
      localStorage.removeItem(key);
      window.confetti?.({ particleCount: 75, spread: 70, origin: { y: 0.65 } });
      onClose();
      window.Swal.fire({ icon: 'success', title: '🎉 Nộp bài thành công!', text: 'Giáo viên đã nhận được bài làm của bạn và sẽ sớm chấm điểm, sửa lỗi chi tiết.', timer: 2500, showConfirmButton: false });
    } catch (e) { fail(e); setSending(false); }
  };

  const footer = (
    <>
      <span className="gfm-guide">💾 Tự động lưu nháp. Bấm <b>Nộp bài</b> để gửi giáo viên chấm.</span>
      <div className="gfm-buttons">
        <button className="gfm-restore" onClick={restore}>🔄 Khôi phục</button>
        <button onClick={onClose}>Đóng</button>
        <button className="gfm-submit" disabled={sending} onClick={submit}>{sending ? 'Đang nộp...' : '📤 Nộp bài'}</button>
      </div>
    </>
  );
  return (
    <EditorWindow badge="✍️ LÀM BÀI TẬP" name={lesson} folder={folder.name} tabs={[['work', '✏️ Bài làm'], ['prompt', '📋 Đề bài']]} tab={tab} onTab={setTab} onClose={onClose} footer={footer}>
      <RichEditor ref={editor} hidden={tab !== 'work'} html={start} onChange={keepDraft} badge="💡 Ghi chú / Ví dụ bài làm" placeholder="Nhập câu trả lời hoặc dịch câu trực tiếp vào đây..." />
      {tab === 'prompt' && (
        <div className="gfm-preview-wrapper">
          <div className="gfm-preview-card">
            <h2><span className="gfm-badge">📋 ĐỀ BÀI TẬP</span> {lesson}</h2>
            <div className="exercise-prompt-body" dangerouslySetInnerHTML={{ __html: promptHtml }} />
          </div>
        </div>
      )}
    </EditorWindow>
  );
}
