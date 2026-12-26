// Các tab soạn bằng chữ theo định dạng riêng: Hội thoại, Nghe, Đọc, Văn hóa, Phát âm
import { Columns, Input, Script, Area } from './fields.jsx';
import { ItemList, PictureButton } from './items.jsx';
import {
  badQuestions, parsePassage, parsePronExamples, parseQuestions, parseScript, scriptInfo, serializePassage, serializePron, serializeQuestions, serializeScript,
} from './logic.js';
import { patchItem } from './store.js';

const editor = (kind, item) => (field, parse = (x) => x) => (text) => patchItem(kind, item._k, { [field]: parse(text) });
const Warn = ({ children }) => <> · <span style={{ color: 'var(--warn)' }}>{children}</span></>;

function Info({ lines, questions }) {
  const { lines: n, speakers, untranslated } = scriptInfo(lines);
  return (
    <div className="hint">
      {n ? <>{`${n} câu · nhân vật: ${speakers.join(', ') || '(không có)'}`}{untranslated ? <Warn>{`${untranslated} câu chưa có bản dịch`}</Warn> : ' · đủ bản dịch'}</> : 'Chưa có câu nào.'}
      {questions && <>{` · ${questions.length} câu hỏi`}{badQuestions(questions) > 0 && ' · '}<QuestionNote questions={questions} /></>}
    </div>
  );
}
// Câu hỏi thiếu đáp án sẽ không được lưu
function QuestionNote({ questions }) {
  const n = badQuestions(questions);
  return n > 0 && <span style={{ color: 'var(--warn)' }}>{`${n} câu hỏi thiếu đáp án, sẽ bị bỏ khi lưu (cần ≥ 2 lựa chọn và đúng 1 dòng *)`}</span>;
}

const TitleAndAudio = ({ item, on, title, audio }) => (
  <Columns of="1fr 1fr" align="end">
    <Input label="Tiêu đề (tùy chọn)" value={item.title || ''} onText={on('title')} placeholder={title} />
    <Input label="Link audio mp3 (tùy chọn)" value={item.audio || ''} onText={on('audio')} placeholder={audio} />
  </Columns>
);

export function Dialogues({ list, media }) {
  return (
    <ItemList
      kind="dialogues" list={list} name="đoạn hội thoại" heading={(d, i) => `💬 Đoạn ${i + 1}`}
      hint={<>Mỗi câu một dòng dạng <code>A: 안녕하세요?</code>, dòng <code>= …</code> ngay dưới là bản dịch, dòng <code>(…)</code> là lời dẫn / chuyển cảnh.</>}
      blank={<>Chưa có hội thoại. Bấm <b>＋ Thêm đoạn hội thoại</b> rồi dán kịch bản.</>}
      tools={(d, i) => <PictureButton kind="dialogues" item={d} label={d.title || `Mục ${i + 1}`} src={media[d.id]} what="Tranh minh họa đoạn hội thoại" />}
    >
      {(d) => {
        const on = editor('dialogues', d);
        return (
          <>
            <TitleAndAudio item={d} on={on} title="VD: 말하기 1 — Ở quán cà phê" audio="https://… (để trống thì web tự đọc)" />
            <Script label="Kịch bản" rows={8} initial={serializeScript(d.lines)} onText={on('lines', parseScript)} placeholder={'A: 안녕하세요? 저는 마리코예요.\n= Xin chào, tôi là Mariko.\nB: 안녕하세요? 저는 스티븐이에요.'} />
            <Info lines={d.lines} />
          </>
        );
      }}
    </ItemList>
  );
}

export function Listening({ list }) {
  return (
    <ItemList
      kind="listening" list={list} name="bài nghe" heading={(d, i) => `🎧 Bài nghe ${i + 1}`}
      hint={<>Lời thoại soạn giống hội thoại. Câu hỏi: <code>? câu hỏi</code>, <code>= dịch</code>, <code>- đáp án sai</code>, <code>* đáp án đúng</code>, <code>&gt; giải thích</code>.</>}
      blank={<>Chưa có bài nghe. Bấm <b>＋ Thêm bài nghe</b> rồi dán lời thoại và câu hỏi.</>}
    >
      {(d) => {
        const on = editor('listening', d);
        return (
          <>
            <TitleAndAudio item={d} on={on} title="VD: 듣기 1 — Ở thư viện" audio="https://… (để trống thì web đọc theo vai)" />
            <Columns of="1fr 1fr">
              <Script label="Lời thoại" rows={10} initial={serializeScript(d.lines)} onText={on('lines', parseScript)} placeholder={'정우: 어디에 가요?\n= Bạn đi đâu thế?\n유진: 도서관에 가요.'} />
              <Script label="Câu hỏi" rows={10} initial={serializeQuestions(d.questions)} onText={on('questions', parseQuestions)} placeholder={'? 유진 씨는 어디에 가요?\n= Yu-jin đi đâu?\n- 학교\n* 도서관\n- 식당\n> 유진: 도서관에 가요.'} />
            </Columns>
            <Info lines={d.lines} questions={d.questions || []} />
          </>
        );
      }}
    </ItemList>
  );
}

// Đọc và Văn hóa: đoạn văn; Đọc có thêm câu hỏi và đề viết
export function Passages({ kind, list, media }) {
  const reading = kind === 'reading';
  return (
    <ItemList
      kind={kind} list={list} name={reading ? 'bài đọc' : 'mục văn hóa'} heading={(d, i) => `${reading ? '📖' : '🏮'} ${i + 1}. ${d.title || ''}`}
      hint={<>Mỗi câu / đoạn một dòng tiếng Hàn, dòng <code>= …</code> ngay dưới là bản dịch.{reading && ' Câu hỏi soạn như bài nghe.'}</>}
      tools={(d, i) => <PictureButton kind={kind} item={d} label={d.title || `Mục ${i + 1}`} src={media[d.id]} />}
    >
      {(d) => {
        const on = editor(kind, d);
        const passage = <Script label={reading ? 'Bài đọc' : 'Nội dung'} rows={10} initial={serializePassage(d.lines)} onText={on('lines', parsePassage)} placeholder={'저는 한국어를 공부합니다.\n= Tôi học tiếng Hàn.'} />;
        return (
          <>
            <Input label="Tiêu đề" value={d.title || ''} onText={on('title')} />
            {!reading ? passage : (
              <>
                <Columns of="1fr 1fr">
                  {passage}
                  <Script label="Câu hỏi đọc hiểu" rows={10} initial={serializeQuestions(d.questions)} onText={on('questions', parseQuestions)} hint={badQuestions(d.questions) > 0 && <QuestionNote questions={d.questions} />} placeholder={'? 이 사람은 무엇을 공부해요?\n= Người này học gì?\n- 영어\n* 한국어'} />
                </Columns>
                <Columns of="1fr 1fr">
                  <Area label="Đề luyện viết (tùy chọn)" rows={3} className="kr" value={d.task || ''} onText={on('task')} />
                  <Area label="Dịch đề viết" rows={3} value={d.taskVi || ''} onText={on('taskVi')} />
                </Columns>
              </>
            )}
          </>
        );
      }}
    </ItemList>
  );
}

export function Pron({ list }) {
  return (
    <ItemList
      kind="pron" list={list} name="mục phát âm" heading={(d, i) => `🗣 ${i + 1}. ${d.title || ''}`}
      hint={<>Quy tắc viết tự do. Ví dụ: mỗi dòng <code>한국어 [한구거] = tiếng Hàn</code> (phần [ ] và = … tùy chọn).</>}
    >
      {(d) => {
        const on = editor('pron', d);
        return (
          <>
            <Input label="Tiêu đề" value={d.title || ''} onText={on('title')} />
            <Input
              label="Công thức (sơ đồ lớn trên trang học)" className="kr" value={d.formula || ''} onText={on('formula')} placeholder="[ㄱ] [ㄷ] [ㅂ] + ㅎ → [ㅋ] [ㅌ] [ㅍ]"
              hint={<>Cách nhau bằng dấu cách; <code>[ㅋ]</code> = âm đọc ra (tô màu), <code>+</code> <code>→</code>, <code>|</code> xuống dòng, <code>_</code> = dấu cách trong một ô, <code>↗ ↘</code> = ngữ điệu.</>}
            />
            <Area label="Quy tắc (giải thích)" rows={4} value={d.rule || ''} onText={on('rule')} />
            <Columns of="1fr 1fr">
              <Script
                label="Ví dụ" rows={12} initial={serializePron(d.examples)} onText={on('examples', parsePronExamples)} placeholder={'# Từ mẫu\n축하해요 [추카해요] = chúc mừng\n# Luyện câu\n생일 축하해요. [추카해요] = Chúc mừng sinh nhật.\n# Hội thoại\n…'}
                hint={<>Nhóm bằng dòng <code># Từ mẫu</code>, <code># Luyện câu</code>, <code># Hội thoại</code>. Hội thoại một dòng hai lượt: <code>A … — B …</code></>}
              />
              <Script
                label='Câu hỏi "Đọc thế nào?"' rows={12} initial={serializeQuestions(d.quiz)} onText={on('quiz', parseQuestions)} placeholder={'? 축하해요\n= Đọc thế nào?\n* [추카해요]\n- [축하해요]\n- [추까해요]'}
                hint={<>Soạn như câu hỏi bài nghe. "Nghe & chọn" tự tạo từ ví dụ. <QuestionNote questions={d.quiz} /></>}
              />
            </Columns>
          </>
        );
      }}
    </ItemList>
  );
}
