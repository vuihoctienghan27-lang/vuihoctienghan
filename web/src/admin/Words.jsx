import { memo, useEffect, useRef } from 'react';
import { addItem, pasteWords } from './actions.jsx';
import { Moves, PictureButton, Blank } from './items.jsx';
import { duplicateWords, movedTo, withoutDuplicates } from './logic.js';
import { dropItem, editList, patchItem } from './store.js';
import { dragRow } from './dragRow.js';

const FIELDS = [['word', '단어', 'kr'], ['meaning', 'Nghĩa'], ['ex_kr', '예문', 'kr', 'col-ex'], ['ex_vn', 'Dịch ví dụ', '', 'col-ex']];

export default function Words({ list, media }) {
  const body = useRef(null), added = useRef(false);
  const dup = duplicateWords(list);
  const add = () => { added.current = true; addItem('words'); };
  useEffect(() => {
    if (!added.current) return;
    added.current = false;
    body.current.lastElementChild.querySelector('input').focus();
  }, [list.length]);
  const drag = (e) => {
    const grip = e.target.closest('.grip');
    if (!grip || e.button > 0) return;
    e.preventDefault();
    const from = grip.closest('tr').sectionRowIndex;
    dragRow(body.current, from, e, (to) => editList('words', (words) => movedTo(words, from, to)));
  };
  const enter = (e) => { // Enter ở dòng cuối → thêm dòng (trừ khi đang gõ dở một chữ Hàn)
    if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.target.matches('input') && !e.target.closest('tr').nextSibling) { e.preventDefault(); add(); }
  };
  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={add}>＋ Thêm dòng</button>
        <button className="btn" onClick={pasteWords}>📋 Dán danh sách</button>
        {dup.size > 0 && <button className="btn" onClick={() => editList('words', withoutDuplicates)}>{`🧹 Xóa ${dup.size} dòng trùng`}</button>}
        <span className="grow" />
        <span className="hint">Ô vàng = từ bị trùng. Dòng để trống từ sẽ bị bỏ khi lưu. Bấm 🖼 để thêm / đổi ảnh (lưu ngay). Kéo ⋮⋮ ở cột số để đổi vị trí từ.</span>
      </div>
      {list.length ? (
        <div style={{ overflowX: 'auto' }}>
          <table className="words">
            <thead><tr><th>#</th><th title="Ảnh minh họa">Ảnh</th><th>Từ (한국어)</th><th>Nghĩa</th><th className="col-ex">Ví dụ</th><th className="col-ex">Dịch ví dụ</th><th /></tr></thead>
            <tbody ref={body} onPointerDown={drag} onKeyDown={enter}>
              {list.map((w, i) => <Row key={w._k} word={w} i={i} last={i === list.length - 1} dup={dup.has(i)} src={media[w.id]} />)}
            </tbody>
          </table>
        </div>
      ) : <Blank>Chưa có từ vựng. Bấm <b>📋 Dán danh sách</b> để thêm nhanh nhiều từ.</Blank>}
    </>
  );
}

const Row = memo(function Row({ word, i, last, dup, src }) {
  return (
    <tr className={dup ? 'dup' : ''} title={dup ? 'Từ bị trùng trong bài' : ''}>
      <td className="idx"><span className="grip" title="Kéo để đổi vị trí">{i + 1}</span></td>
      <td className="pic"><PictureButton kind="words" item={word} label={word.word || `Từ ${i + 1}`} src={src} what="Ảnh minh họa của từ" /></td>
      {FIELDS.map(([field, placeholder, className = '', cell]) => (
        <td key={field} className={cell}><input className={className} aria-label={placeholder} placeholder={placeholder} value={word[field] || ''} onChange={(e) => patchItem('words', word._k, { [field]: e.target.value })} /></td>
      ))}
      <td className="ops"><Moves kind="words" i={i} last={last} onRemove={() => dropItem('words', word._k)} /></td>
    </tr>
  );
});
