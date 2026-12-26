import { useId, useState } from 'react';

function Labelled({ label, style, hint, children }) {
  const id = useId();
  return <div className="field" style={style}><label htmlFor={id}>{label}</label>{children(id)}{hint && <span className="hint">{hint}</span>}</div>;
}
export const Input = ({ label, style, hint, onText, ...rest }) => (
  <Labelled {...{ label, style, hint }}>{(id) => <input id={id} onChange={onText && ((e) => onText(e.target.value))} {...rest} />}</Labelled>
);
export const Select = ({ label, style, hint, onText, children, ...rest }) => (
  <Labelled {...{ label, style, hint }}>{(id) => <select id={id} onChange={onText && ((e) => onText(e.target.value))} {...rest}>{children}</select>}</Labelled>
);
export const Area = ({ label, style, hint, onText, ...rest }) => (
  <Labelled {...{ label, style, hint }}>{(id) => <textarea id={id} onChange={onText && ((e) => onText(e.target.value))} {...rest} />}</Labelled>
);
// Ô soạn theo định dạng riêng: giữ nguyên chữ người dùng gõ, còn dữ liệu là kết quả đọc được từ chữ đó.
// Muốn viết lại chữ theo dữ liệu (sau khi lưu, đổi dạng bài) thì đổi key.
export function Script({ initial, onText, ...rest }) {
  const [text, setText] = useState(initial);
  return <Area className="kr" value={text} onText={(next) => { setText(next); onText(next); }} {...rest} />;
}
export const Options = ({ of }) => Object.entries(of).map(([key, label]) => <option key={key} value={key}>{label}</option>);
export const StageOptions = ({ stages = [] }) => <><option value="">— Chưa phân giai đoạn —</option>{stages.map((s) => <option key={s} value={s}>{s}</option>)}</>;
export const Columns = ({ of, align = 'start', children }) => <div className="editor-head" style={{ padding: 0, gridTemplateColumns: of, alignItems: align }}>{children}</div>;
export const Hint = (props) => <div className="hint" {...props} />;
