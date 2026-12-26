import { useEffect, useRef, useState } from 'react';
import { plain } from '../shared/text.js';
import { brief, suggest } from './logic.js';

// Ô tìm kiếm có gợi ý. onSearch(chữ) chạy khi bấm Tra, Enter hoặc chọn một gợi ý.
export default function SearchBox({ index, text, setText, onSearch }) {
  const input = useRef(null);
  const [typed, setTyped] = useState(null); // chữ đang gõ, null = không hiện gợi ý
  const [options, setOptions] = useState([]);
  const [active, setActive] = useState(-1);
  const open = typed !== null && options.length > 0;

  // Máy tính: gõ được ngay. Điện thoại thì không, vì bàn phím sẽ bật lên che trang
  useEffect(() => {
    if (!text && window.matchMedia('(pointer: fine)').matches) input.current.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (typed === null || !index) { setOptions([]); return undefined; }
    const timer = setTimeout(() => { setOptions(suggest(index, typed)); setActive(-1); }, 120);
    return () => clearTimeout(timer);
  }, [typed, index]);

  const submit = (value) => {
    setTyped(null);
    setActive(-1);
    if (!value.trim()) { input.current.focus(); return; }
    if (window.matchMedia('(pointer: coarse)').matches) input.current.blur();
    onSearch(value);
  };
  const onKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return; // bộ gõ tiếng Hàn đang ghép chữ
    if (e.key === 'Escape') setTyped(null);
    if (!open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    const n = options.length + 1; // thêm 1 chỗ: quay về ô nhập
    setActive((active + 1 + (e.key === 'ArrowDown' ? 1 : -1) + n) % n - 1);
  };
  const wordOf = (entry) => entry.base || entry.w;

  return (
    <form className="d-search" role="search" onSubmit={(e) => { e.preventDefault(); submit(open && active >= 0 ? wordOf(options[active]) : text); }}>
      <div className="d-bar">
        <input
          ref={input} type="text" placeholder="Nhập từ tiếng Hàn hoặc tiếng Việt" aria-label="Từ cần tra"
          autoComplete="off" autoCapitalize="off" spellCheck="false" enterKeyHint="search"
          role="combobox" aria-expanded={open} aria-controls="d-options" aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `d-option-${active}` : undefined}
          value={text} onChange={(e) => { setText(e.target.value); setTyped(e.target.value); }}
          onKeyDown={onKeyDown} onBlur={() => setTyped(null)}
        />
        {text && (
          <button type="button" className="d-clear" aria-label="Xoá chữ đã nhập" onClick={() => { setText(''); setTyped(null); input.current.focus(); }}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        )}
        <button className="d-go">Tra</button>
      </div>
      {open && (
        // mousedown: chặn ô nhập mất focus trước khi kịp bấm vào gợi ý
        <ul className="d-options" id="d-options" role="listbox" aria-label="Gợi ý" onMouseDown={(e) => e.preventDefault()}>
          {options.map((entry, i) => (
            <li key={wordOf(entry)} id={`d-option-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''} onClick={() => submit(wordOf(entry))}>
              <b lang="ko">{plain(wordOf(entry))}</b><span>{plain(brief(entry, 4, typed || ''))}</span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
