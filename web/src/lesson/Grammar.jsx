import { useState } from 'react';
import { splitTitle } from './logic.js';
import GrammarContent from '../shared/GrammarContent.jsx';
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
      <div className="cl-gbody">{opened && <GrammarContent className="kr" html={grammar.contentHtml || '<p><i>(Chưa có nội dung)</i></p>'} title={grammar.title} libId={grammar.libId} />}</div>
    </div>
  );
}
