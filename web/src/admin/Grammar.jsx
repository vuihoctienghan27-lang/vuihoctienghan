import { editGrammar, librarySize, pickGrammar, previewGrammar } from './actions.jsx';
import { Blank, Moves } from './items.jsx';
import { dropItem } from './store.js';

export default function Grammar({ list }) {
  return (
    <>
      <div className="toolbar">
        <button className="btn primary" onClick={pickGrammar}>📗 Chọn từ Thư viện ngữ pháp</button>
        <button className="btn" onClick={() => editGrammar(null)}>✍️ Tự soạn</button>
      </div>
      {list.map((g, i) => (
        <div key={g._k} className="gram-item">
          <span className="badge">{i + 1}</span>
          <div style={{ flex: 1, minWidth: 0 }}><div className="t kr">{g.title}</div><div className="src">{g.libId ? `📗 Từ thư viện: ${g.libId}` : '✍️ Tự soạn'}</div></div>
          <button className="btn ghost sm" title="Xem thử" onClick={() => previewGrammar(g)}>👁</button>
          <button className="btn ghost sm" title="Sửa" onClick={() => editGrammar(g)}>✎</button>
          <Moves kind="grammar" i={i} last={i === list.length - 1} onRemove={() => dropItem('grammar', g._k)} />
        </div>
      ))}
      {!list.length && <Blank>Chưa có ngữ pháp. Chọn từ thư viện ({librarySize()} điểm ngữ pháp có sẵn) hoặc tự soạn.</Blank>}
    </>
  );
}
