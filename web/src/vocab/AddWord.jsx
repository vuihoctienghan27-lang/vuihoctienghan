import { useEffect, useRef, useState } from 'react';
import { suggest } from './lexicon.js';
import { fail, tell } from './Dialog.jsx';

// Ô nhập không điều khiển (ref): bộ gõ Telex của site (web-telex.js) sửa thẳng value của ô
export default function AddWord({ onAdd }) {
  const word = useRef(null);
  const meaning = useRef(null);
  const picked = useRef(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFound([]);
    if (!query) return undefined;
    let stale = false;
    const timer = setTimeout(async () => {
      const list = await suggest(query);
      if (!stale) setFound(list);
    }, 500);
    return () => { stale = true; clearTimeout(timer); };
  }, [query]);

  const pick = (s) => {
    word.current.value = s.word;
    meaning.current.value = s.meaning;
    picked.current = s.extra ? s : null;
    setFound([]);
  };

  const submit = async (e) => {
    e.preventDefault();
    const w = word.current.value.trim();
    const m = meaning.current.value.trim();
    if (!w || !m) { tell('info', 'Nhắc nhở', 'Vui lòng nhập đủ từ và nghĩa!'); return; }
    setBusy(true);
    setQuery('');
    try {
      // Đã chọn gợi ý rồi lại gõ từ khác → không dùng câu ví dụ của gợi ý cũ
      const p = picked.current;
      await onAdd(w, m, p && p.word === w ? p.extra : null);
      picked.current = null;
      word.current.value = '';
      meaning.current.value = '';
      word.current.focus();
    } catch (err) { fail(err); }
    setBusy(false);
  };

  return (
    <form className="add-word-row" onSubmit={submit} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFound([]); }}>
      <div className="add-word-input-wrapper">
        <input ref={word} type="text" placeholder="Nhập từ vựng..." aria-label="Từ vựng" autoComplete="off" onInput={(e) => setQuery(e.target.value.trim())} />
      </div>
      <div className="add-word-input-wrapper">
        <input ref={meaning} type="text" placeholder="Nghĩa dịch..." aria-label="Nghĩa" autoComplete="off" />
        {found.length > 0 && (
          <div className="suggest-box open">
            {found.map((s) => (
              <button key={s.meaning} type="button" className="suggest-item" onPointerDown={(e) => e.preventDefault()} onClick={() => pick(s)}>
                <span>{`${s.icon} ${s.label || s.meaning}`}</span>{s.note && <small>{s.note}</small>}
              </button>
            ))}
          </div>
        )}
      </div>
      <button disabled={busy}>{busy ? 'Đang thêm...' : 'Thêm từ'}</button>
    </form>
  );
}
