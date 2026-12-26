import { useState } from 'react';
import { Columns, Input, Options, Script, Select } from './fields.jsx';
import { ItemList } from './items.jsx';
import { changeKind, editExItems, EX_KINDS, EX_PARTS, exImageIds, parseOptions, serializeExItems } from './logic.js';
import { patchItem } from './store.js';

const SAMPLES = {
  fill: '1) 저는 ___ 사람이에요. | 한국\n2) ___ 반갑___. | 만나서 || 습니다\n3) T: 안녕히 가세요. → S: ___. | 안녕히 계세요 | 🔊 안녕히 가세요.',
  choice: '1) 나나(___) 중국 사람이에요. | 은 ; *는', match: '1) 카말 · 요리사 | ②', free: '___ 씨, 한국 사람입니까? | 네, 한국 사람입니다.',
};

function Thumbs({ exercise, media }) {
  const urls = exImageIds(exercise).map((id) => media[id]).filter(Boolean);
  return (
    <>
      {urls.slice(0, 4).map((src, i) => <img key={i} className="ex-thumb" src={src} alt="" title="Ảnh minh họa (từ file nhập)" />)}
      {urls.length > 4 && <span className="hint" style={{ marginRight: 6 }}>{`+${urls.length - 4} ảnh`}</span>}
    </>
  );
}

export default function Exercises({ list, media }) {
  return (
    <>
      <ItemList
        kind="exercises" list={list} name="bài tập" heading={(e, i) => `📝 ${i + 1}. ${e.part || ''}${e.sub ? ` · ${e.sub}` : ''} — ${e.no || ''}`}
        hint={<>Mỗi câu một dòng: <code>câu hỏi | đáp án</code>. Chỗ trống <code>___</code>; nhiều chỗ trống: <code>đáp án 1 || đáp án 2</code>; nhiều cách viết: <code>a/b</code>; dạng chọn: <code>A ; *B</code>; máy đọc: <code>| 🔊 câu</code>.</>}
        tools={(e) => <Thumbs exercise={e} media={media} />}
      >
        {(e) => <Exercise e={e} />}
      </ItemList>
      <datalist id="exParts">{EX_PARTS.map((x) => <option key={x} value={x} />)}</datalist>
    </>
  );
}

function Exercise({ e }) {
  const edit = (patch) => patchItem('exercises', e._k, patch);
  const text = (field) => ({ value: e[field] || '', onText: (value) => edit({ [field]: value }) });
  const count = (e.items || []).length, match = e.kind === 'match';
  return (
    <>
      <Columns of="1.2fr 1.6fr .8fr 1fr">
        <Input label="Phần" className="kr" list="exParts" {...text('part')} />
        <Input label="Mục ngữ pháp (tùy chọn)" className="kr" {...text('sub')} />
        <Input label="Số" className="kr" {...text('no')} />
        <Select label="Dạng" value={e.kind} onText={(kind) => edit(changeKind(e, kind))}><Options of={EX_KINDS} /></Select>
      </Columns>
      <Columns of="1fr 1fr">
        <Input label="Đề (tiếng Hàn)" className="kr" {...text('kr')} />
        <Input label="Đề (tiếng Việt)" {...text('vi')} />
      </Columns>
      <Columns of={match ? '2fr 1fr' : '1fr'}>
        <Input label="Ví dụ [보기] (tùy chọn)" className="kr" {...text('ex')} />
        {match && <OptionsInput initial={e.opts} onChange={(opts) => edit({ opts })} />}
      </Columns>
      <Script
        key={e.kind} label={`Câu hỏi (${count})`} rows={Math.min(14, Math.max(4, count + 1))} initial={serializeExItems(e)} placeholder={SAMPLES[e.kind] || SAMPLES.fill}
        onText={(value) => edit({ items: editExItems(e, value) })}
      />
    </>
  );
}

function OptionsInput({ initial = [], onChange }) {
  const [text, setText] = useState(initial.join(' ; '));
  return <Input label="Các lựa chọn để nối" className="kr" value={text} onText={(next) => { setText(next); onChange(parseOptions(next)); }} placeholder="① ; ② ; ③ ; ④" />;
}
