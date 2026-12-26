// Nội dung các hộp thoại. Mỗi form gán form.read = hàm trả giá trị khi bấm nút xác nhận (ném Invalid nếu thiếu)
import { useEffect, useState } from 'react';
import { Invalid } from './dialogs.jsx';
import { Area, Hint, Input, Options, Select, StageOptions } from './fields.jsx';
import { fromLibrary, GRAMMAR_LEVELS, isImageValue, LEVELS, parsePaste, searchLibrary } from './logic.js';
import { loadImage, shrink } from './pictures.js';
import { addItems, useStore } from './store.js';

const need = (value, message) => { if (!value) throw new Invalid(message); return value; };
function useFields(initial) {
  const [values, setValues] = useState(initial);
  return [values, (name) => (text) => setValues((old) => ({ ...old, [name]: text }))];
}

export function CurriculumForm({ form, cur = {} }) {
  const [v, on] = useFields({ title: cur.title || '', level: cur.level || 'socap1', icon: cur.icon || '📘', description: cur.description || '', order: String(cur.order ?? '') });
  form.read = () => ({
    title: need(v.title.trim(), 'Vui lòng nhập tên giáo trình'), level: v.level, icon: v.icon.trim() || '📘',
    description: v.description.trim(), order: v.order.trim() === '' ? 999 : Number(v.order),
  });
  return (
    <div className="sw-form">
      <Input label="Tên giáo trình" value={v.title} onText={on('title')} placeholder="VD: Tiếng Hàn Tổng hợp 1" data-focus />
      <div className="row2">
        <Select label="Cấp độ" value={v.level} onText={on('level')}><Options of={LEVELS} /></Select>
        <Input label="Biểu tượng (emoji)" value={v.icon} onText={on('icon')} maxLength={4} />
      </div>
      <Hint>🔒 Chỉ giáo viên thấy toàn bộ kho. Học viên chỉ xem được khi giáo trình được <b>gán cho lớp</b> của mình (nút 👥 Gán cho lớp).</Hint>
      <Area label="Mô tả ngắn" rows={2} value={v.description} onText={on('description')} placeholder="Giáo trình dùng cho lớp…" />
      <Input label="Thứ tự hiển thị" type="number" value={v.order} onText={on('order')} placeholder="Nhỏ hiện trước" />
    </div>
  );
}

export function LessonForm({ form, stages, stage }) {
  const [v, on] = useFields({ title: '', stage });
  form.read = () => ({ title: need(v.title.trim(), 'Nhập tên bài'), stage: v.stage });
  return (
    <div className="sw-form">
      <Input label="Tên bài" value={v.title} onText={on('title')} placeholder="VD: Bài 1. 소개 — Giới thiệu" data-focus />
      <Select label="Giai đoạn" value={v.stage} onText={on('stage')}><StageOptions stages={stages} /></Select>
    </div>
  );
}

export function PasteForm({ form, words }) {
  const [text, setText] = useState('');
  const [skip, setSkip] = useState(true);
  const found = parsePaste(text, words, skip);
  const good = found.filter((x) => !x.bad && !x.skip), bad = found.filter((x) => x.bad).length, same = found.length - good.length - bad;
  form.read = () => { need(good.length, 'Không có từ hợp lệ để thêm'); return good; };
  return (
    <div className="sw-form">
      <Hint>Mỗi dòng một từ. Dán thẳng từ Excel/Google Sheets (cột: Từ | Nghĩa | Ví dụ | Dịch ví dụ), hoặc gõ dạng <code>사과 : quả táo</code>, <code>사과 - quả táo</code>, <code>사과 = quả táo</code>.</Hint>
      <textarea rows={10} className="kr" aria-label="Danh sách từ" value={text} onChange={(e) => setText(e.target.value)} placeholder={'학교\ttrường học\n선생님 : giáo viên\n학생 - học sinh'} data-focus />
      <label className="check"><input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Bỏ qua từ đã có trong bài</label>
      <Hint>{found.length > 0 && [`${good.length} từ sẽ được thêm`, same && `${same} trùng (bỏ qua)`, bad && `${bad} dòng lỗi`].filter(Boolean).join(' · ')}</Hint>
      <div className="paste-preview">
        {found.slice(0, 200).map((x, i) => (x.bad
          ? <div key={i} className="bad">⚠ Không tách được nghĩa: {x.raw}</div>
          : <div key={i} className={x.skip ? 'skip' : ''}><b className="kr">{x.word}</b><span>{x.meaning}</span>{x.skip && <span>(trùng)</span>}</div>))}
      </div>
    </div>
  );
}

export function LibraryForm({ library }) {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const { lesson } = useStore();
  const have = new Set(lesson.grammar.map((g) => g.libId));
  const found = searchLibrary(library, query, level);
  return (
    <div className="sw-form">
      <div className="row2">
        <input aria-label="Tìm ngữ pháp" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm: 은/는, -고 싶다, muốn…" data-focus />
        <select aria-label="Cấp độ" value={level} onChange={(e) => setLevel(e.target.value)}><option value="">Tất cả cấp độ</option><Options of={GRAMMAR_LEVELS} /></select>
      </div>
      <div className="lib-list">
        {found.map((g, i) => ( // thư viện có thể trùng id nên không dùng id làm key
          <div key={i} className={`lib-row${have.has(g.id) ? ' added' : ''}`}>
            <span className="k kr">{g.korean}</span><span className="v">{g.vietnamese}</span><span className="badge">{GRAMMAR_LEVELS[g.level]}</span>
            {have.has(g.id) ? <span className="badge public">Đã thêm</span> : <button type="button" className="btn sm" onClick={() => addItems('grammar', [fromLibrary(g)])}>＋ Thêm</button>}
          </div>
        ))}
        {!found.length && <Hint style={{ padding: 12 }}>Không tìm thấy.</Hint>}
      </div>
    </div>
  );
}

export function GrammarForm({ form, item }) {
  const [v, on] = useFields({ title: item.title, contentHtml: item.contentHtml });
  form.read = () => ({ title: need(v.title.trim(), 'Nhập tiêu đề'), contentHtml: v.contentHtml });
  return (
    <div className="sw-form">
      <Input label="Tiêu đề" className="kr" value={v.title} onText={on('title')} placeholder="VD: -고 싶다 - Muốn làm gì" data-focus />
      <Area label="Nội dung (HTML)" rows={14} className="kr code" value={v.contentHtml} onText={on('contentHtml')} />
      {item.libId && <Hint>Nội dung lấy từ thư viện. Chỉnh ở đây chỉ áp dụng cho giáo trình này.</Hint>}
    </div>
  );
}

export function PictureForm({ form, current, maxSide }) {
  const [url, setUrl] = useState(current.startsWith('https://') ? current : '');
  const [picked, setPicked] = useState(current);
  const [error, setError] = useState('');
  const value = url.trim() || picked;
  const pick = async (file) => {
    try { setPicked(await shrink(file, maxSide)); setUrl(''); setError(''); } catch { setError('Không đọc được file ảnh này'); }
  };
  useEffect(() => {
    const paste = (e) => {
      const item = [...(e.clipboardData?.items || [])].find((x) => x.kind === 'file' && x.type.startsWith('image/'));
      if (item) { e.preventDefault(); pick(item.getAsFile()); }
    };
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, []);
  form.read = async () => {
    need(value, 'Chưa có ảnh: dán link, chọn file hoặc Ctrl+V');
    need(isImageValue(value), 'Link phải bắt đầu bằng https:// (hoặc dùng ảnh từ máy)');
    await loadImage(value).catch(() => { throw new Invalid('Không tải được ảnh từ link này — hãy dùng link trực tiếp tới file ảnh'); });
    return value;
  };
  return (
    <div className="sw-form">
      <div className="img-prev">{value ? <img src={value} alt="" /> : <span className="hint">Chưa có ảnh</span>}</div>
      <Input label="Dán link ảnh (https://…)" value={url} onText={setUrl} placeholder="https://…/anh.jpg" />
      <Hint>Hoặc <label className="btn sm">📁 Chọn ảnh từ máy<input type="file" accept="image/*" hidden onChange={(e) => { if (e.target.files[0]) pick(e.target.files[0]); }} /></label> — hoặc bấm <b>Ctrl+V</b> để dán ảnh vừa copy. Ảnh từ máy được thu nhỏ còn {maxSide}px.</Hint>
      {error && <Hint role="alert" style={{ color: 'var(--danger)' }}>{error}</Hint>}
      <Hint>Mẹo: link phải là link trực tiếp tới file ảnh (chuột phải vào ảnh → "Sao chép địa chỉ hình ảnh").</Hint>
    </div>
  );
}

export function ClassForm({ form, folders }) {
  const [id, setId] = useState(folders[0].id);
  form.read = () => id;
  return (
    <div className="sw-form">
      <Hint>Từ vựng và ngữ pháp của lớp sẽ được <b>sao chép</b> sang một giáo trình mới. Lớp gốc và tiến độ của học viên không bị thay đổi.</Hint>
      <select aria-label="Lớp" value={id} onChange={(e) => setId(e.target.value)} data-focus>
        {folders.map((f) => <option key={f.id} value={f.id}>{`${f.name} (${f.lessons.length} bài)`}</option>)}
      </select>
    </div>
  );
}

export function ConvertForm({ form, name, lessons }) {
  const [v, on] = useFields({ title: name, level: 'socap1' });
  const [picked, setPicked] = useState(() => new Set(lessons));
  const toggle = (lesson) => setPicked((old) => { const next = new Set(old); if (!next.delete(lesson)) next.add(lesson); return next; });
  form.read = () => {
    need(v.title.trim(), 'Nhập tên giáo trình');
    need(picked.size, 'Chọn ít nhất một bài');
    return { title: v.title.trim(), level: v.level, lessons: lessons.filter((l) => picked.has(l)) };
  };
  return (
    <div className="sw-form">
      <div className="row2">
        <Input label="Tên giáo trình mới" value={v.title} onText={on('title')} data-focus />
        <Select label="Cấp độ" value={v.level} onText={on('level')}><Options of={LEVELS} /></Select>
      </div>
      <div className="toolbar" style={{ margin: 0 }}>
        <b className="hint">Chọn bài cần chuyển</b>
        <button type="button" className="btn sm" onClick={() => setPicked(new Set(lessons))}>Chọn tất cả</button>
        <button type="button" className="btn sm" onClick={() => setPicked(new Set())}>Bỏ chọn</button>
      </div>
      <div className="check-list">
        {lessons.map((l, i) => (
          <label key={i}>
            <input type="checkbox" checked={picked.has(l)} onChange={() => toggle(l)} />
            <span>{l.stage && <><span className="badge">{l.stage}</span> </>}{l.title}</span>
            <span className="c">{l.words.length} từ · {l.grammar.length} NP</span>
          </label>
        ))}
      </div>
      <Hint>🔒 Giáo trình mới chưa gán cho lớp nào, học viên chưa thấy cho tới khi bạn bấm 👥 Gán cho lớp.</Hint>
    </div>
  );
}

export function AssignForm({ cur, linked, others, onPick }) {
  const [id, setId] = useState(others[0]?.id);
  const total = (cur.units || []).length;
  return (
    <div className="assign">
      <div className="lbl">Đang gán</div>
      {linked.map((f) => (
        <div key={f.id} className="as-row">
          <span className="t">👥 {f.name || f.id}</span><span className="m">{Object.keys(f.curLinks[cur.id].lessons || {}).length}/{total} bài</span>
          <button type="button" className="btn sm" onClick={() => onPick('import', f)}>＋ Thêm bài</button>
          <button type="button" className="btn sm" onClick={() => onPick('sync', f)}>🔄 Đồng bộ</button>
          <button type="button" className="btn sm danger" onClick={() => onPick('unlink', f)}>Gỡ</button>
        </div>
      ))}
      {!linked.length && <Hint style={{ padding: '6px 0' }}>Chưa gán cho lớp nào — học viên chưa xem được giáo trình này.</Hint>}
      {others.length > 0 && (
        <>
          <div className="lbl" style={{ marginTop: 12 }}>Gán thêm cho lớp</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <select aria-label="Lớp" style={{ flex: 1 }} value={id} onChange={(e) => setId(e.target.value)}>{others.map((f) => <option key={f.id} value={f.id}>{f.name || f.id}</option>)}</select>
            <button type="button" className="btn primary" onClick={() => onPick('import', others.find((f) => f.id === id))}>Chọn bài…</button>
          </div>
        </>
      )}
      <p className="hint" style={{ marginTop: 12 }}>Học viên chỉ xem được giáo trình đã gán cho lớp mình và chỉ thấy các bài đã chọn. Từ vựng và ngữ pháp của bài được chép vào lớp; sửa giáo trình xong bấm <b>🔄 Đồng bộ</b>.</p>
    </div>
  );
}
