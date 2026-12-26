import { Icon, Tile } from '../shared/icons.jsx';
import { answersOf, sourceInfo } from './logic.js';

export function SourceBadge({ source }) {
  return <span className={`lx-badge ${source}`}>{sourceInfo(source).label}</span>;
}

export function StreakPill({ item }) {
  const streak = Math.min(2, item.streak || 0);
  return (
    <span className="mk-pill">
      Đúng liên tiếp
      <span className="mk-dots" title={`Đúng liên tiếp ${streak}/2`}>
        <i className={streak >= 1 ? 'on' : ''} /><i className={streak >= 2 ? 'on' : ''} />
      </span>
    </span>
  );
}

// Đề và đoạn văn lưu dạng HTML (gạch chân, ảnh…), đã được exam.js / classes/quizAttempt.js làm sạch lúc ghi
const Html = ({ as: Tag = 'div', html, ...props }) => <Tag {...props} dangerouslySetInnerHTML={{ __html: html }} />;

export function Question({ item, children }) {
  return (
    <div className="mk-q">
      {item.sharedHtml && <Html className="shared-text" html={item.sharedHtml} />}
      <div className="mk-stem">
        {item.qNum && <span className="mk-qn">{item.qNum}</span>}
        <Html as="span" html={item.questionHtml || ''} />
      </div>
      {children}
    </div>
  );
}

export function Explanation({ item }) {
  return item.explanationHtml ? <Html className="explanation-content" html={item.explanationHtml} /> : null;
}

// picked = lựa chọn đã bấm; revealed = đã tô đáp án
export function Options({ item, picked, revealed, onPick }) {
  const stateOf = (i) => {
    if (!revealed) return '';
    if (i === item.correctIndex) return ' correct';
    return i === picked ? ' wrong' : '';
  };
  return (
    <div className="mk-opts">
      {(item.options || []).map((text, i) => (
        <button key={i} className={`mk-opt${stateOf(i)}`} disabled={revealed} onClick={() => onPick?.(i)}>
          <span className="mk-key">{i + 1}</span>
          <span>{text}</span>
          <span className="mk-mark ok"><Icon name="checkCircle" /></span>
          <span className="mk-mark no"><Icon name="x" /></span>
        </button>
      ))}
    </div>
  );
}

export function AnswerBox({ item }) {
  return <div className="mk-answer"><Tile name="check" tone="green" /><span>{`Đáp án: ${answersOf(item).join(' / ')}`}</span></div>;
}
