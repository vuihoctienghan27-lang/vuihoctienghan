import { useEffect, useRef } from 'react';
import { startGrammarQuiz } from './grammarQuiz.js';

// Nội dung là HTML giáo viên soạn, kèm bài tập và máy chia (grammar-conjugator*.js) → gắn thẳng vào khung trống.
// Chỉ vẽ lại khi nội dung đổi thật, để không xoá bài đang làm dở.
export default function GrammarContent({ html, title, libId, className = '' }) {
  const box = useRef(null);
  useEffect(() => {
    box.current.innerHTML = html;
    box.current.querySelectorAll('.quiz-section').forEach(startGrammarQuiz);
    mountConjugator(box.current, { title, libId });
  }, [html, title, libId]);
  return <div className={`grammar-content ${className}`} ref={box} />;
}

let library = null;
export const loadLibrary = () => {
  library ||= window.GrammarLibrary ? Promise.resolve() : new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = '/assets/js/grammar-library.js';
    s.onload = s.onerror = resolve;
    document.head.appendChild(s);
  });
  return library;
};

// Ngữ pháp lấy từ thư viện có libId; mục tự soạn phải ghép theo tên, chỉ khi đó mới tải thư viện (file lớn)
async function mountConjugator(box, grammar) {
  const ui = window.GrammarConjugatorUI;
  if (!ui) return;
  if (!ui.keyFor(grammar) && !grammar.libId) await loadLibrary();
  const key = ui.keyFor(grammar);
  if (key && box.isConnected) ui.mount(box, key);
}
