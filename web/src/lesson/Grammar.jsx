import { useEffect, useRef, useState } from 'react';
import { splitTitle } from './logic.js';
import { startGrammarQuiz } from './grammarQuiz.js';
import { Empty, cx, useLesson } from './parts.jsx';

export default function Grammar() {
  const { lesson: { grammar } } = useLesson();
  if (!grammar.length) return <Empty icon="📗">Bài này chưa có ngữ pháp.</Empty>;
  return grammar.map((g, i) => <Item key={i} no={i + 1} grammar={g} startOpen={i === 0} />);
}

function Item({ no, grammar, startOpen }) {
  const [open, setOpen] = useState(startOpen);
  const [opened, setOpened] = useState(startOpen); // mở lần đầu mới vẽ nội dung, đóng lại thì giữ bài đang làm dở
  const { main, sub } = splitTitle(grammar.title, ' - ');
  return (
    <div className={cx('cl-gitem', open && 'open')}>
      <button className="cl-ghead" aria-expanded={open} onClick={() => { setOpen(!open); setOpened(true); }}>
        <span className="no">{no}</span><span className="t kr">{main}{sub && <small>{sub}</small>}</span><span className="chev">▼</span>
      </button>
      <div className="cl-gbody">{opened && <Content grammar={grammar} />}</div>
    </div>
  );
}

// Nội dung là HTML giáo viên soạn, kèm bài tập và máy chia (grammar-conjugator*.js) → gắn thẳng vào khung trống
function Content({ grammar }) {
  const box = useRef(null);
  useEffect(() => {
    box.current.innerHTML = grammar.contentHtml || '<p><i>(Chưa có nội dung)</i></p>';
    box.current.querySelectorAll('.quiz-section').forEach(startGrammarQuiz);
    mountConjugator(box.current, grammar);
  }, [grammar]);
  return <div className="grammar-content kr" ref={box} />;
}

let library = null;
const loadLibrary = () => {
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
