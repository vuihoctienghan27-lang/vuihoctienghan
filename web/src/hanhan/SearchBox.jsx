import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { search } from './logic.js';

const KIND = { root: 'Gốc', hanja: 'Chữ Hán', word: 'Từ' };

// Ô tìm kiếm: gõ chữ Hàn, chữ Hán, âm Hán Việt hoặc nghĩa; ↑ ↓ chọn, Enter mở
export default function SearchBox({ index, onPick, inputRef }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const query = useDeferredValue(text);
  const found = useMemo(() => search(index, query), [index, query]);
  const list = useRef(null);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [at]);

  const go = (item) => { if (!item) return; onPick(item); setText(''); setOpen(false); inputRef.current.blur(); };
  function onKeyDown(e) {
    if (e.nativeEvent.isComposing) return; // đang ghép chữ Hàn: Enter là để chốt chữ, chưa phải để mở
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt((n) => Math.min(n + 1, found.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((n) => Math.max(n - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); go(search(index, text)[at]); }
    else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); inputRef.current.blur(); }
  }
  const show = open && query.trim();
  return (
    <div className="hh-search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <input ref={inputRef} type="search" value={text} placeholder="Tìm gốc, từ, chữ Hán, âm Hán Việt, nghĩa" aria-label="Tìm nội dung bài giảng" autoComplete="off" spellCheck="false"
        role="combobox" aria-expanded={!!show} aria-controls="hhFound" aria-activedescendant={show && found[at] ? `hhF${at}` : undefined}
        onFocus={() => setOpen(true)} onChange={(e) => { setText(e.target.value); setAt(0); setOpen(true); }} onKeyDown={onKeyDown} />
      <kbd>/</kbd>
      {show && (
        <ul id="hhFound" role="listbox" ref={list} className="hh-found">
          {found.map((it, i) => (
            <li key={`${it.kind}${it.ri}-${it.wi ?? it.c ?? ''}`} id={`hhF${i}`} role="option" aria-selected={i === at} onPointerDown={(e) => { e.preventDefault(); go(it); }} onPointerMove={() => i !== at && setAt(i)}>
              <b lang="ko">{it.title}</b><span>{it.sub}</span><em>{KIND[it.kind]}</em>
            </li>
          ))}
          {!found.length && <li className="none">Không có kết quả cho “{query.trim()}”. Thử gõ chữ Hàn hoặc nghĩa ngắn hơn.</li>}
        </ul>
      )}
    </div>
  );
}
