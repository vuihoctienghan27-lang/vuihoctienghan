// Bài làm bài tập tương tác của học viên. Đề là HTML gắn thẳng vào trang nên câu trả lời đọc và điền lại qua DOM.
// Mỗi câu nhận diện bằng "vị trí + mã băm đề bài": giáo viên sửa đề thì câu đã đổi không bị điền nhầm đáp án cũ.
// Mã băm và tên khoá phải giữ nguyên, vì bài làm và sổ câu sai đã lưu dựa vào đó.
export function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
export const itemKey = (stem, index) => `${index}_${hash(stem.trim())}`;
export const isInteractive = (ex) => Boolean(ex?.quiz?.length) || /class="quiz-(?:section|q|translate-card)"/.test(ex?.promptHtml || '');
export const attemptKey = (folderId, exId, uid) => `quiz_attempt_${folderId}_${exId}_${uid}`;
export const draftKey = (folderId, exId) => `draft_ws_${folderId}_${exId}`;

// Bản trên máy mới hơn (lúc trước mất mạng) thì lấy bản trên máy
export function newerAttempt(local, remote, remoteAt) {
  return local && (!remote || (local.savedAt || 0) > remoteAt) ? { attempt: local, at: local.savedAt || 0, local: true } : { attempt: remote, at: remoteAt, local: false };
}

const items = (root) => [...root.querySelectorAll('.quiz-q, .quiz-translate-card')];
const stemOf = (el) => el.querySelector('.quiz-stem')?.textContent || '';
const isTranslate = (el) => el.classList.contains('quiz-translate-card');

function answerOf(el, done) {
  if (isTranslate(el)) {
    const v = el.querySelector('textarea')?.value || '', r = el.querySelector('.quiz-answer-reveal')?.style.display === 'block';
    return v || r ? { t: 'tr', v, r } : null;
  }
  const type = el.dataset.type || 'mc';
  if (type === 'fill') {
    const v = el.querySelector('.quiz-fill input')?.value || '';
    if (done) return { t: 'fill', v, done: true };
    return v ? { t: 'fill', v } : null;
  }
  if (type === 'match') {
    const m = [...el.querySelectorAll('[data-side="l"].matched')].map((x) => x.dataset.pair);
    return m.length ? { t: 'match', m } : null;
  }
  return done ? { t: type, v: el.querySelector('.quiz-opt.wrong, .quiz-tf button.wrong')?.dataset.v ?? el.dataset.answer } : null;
}

export function readAttempt(root) {
  const state = { answers: {}, answered: 0, correct: 0, total: 0 };
  items(root).forEach((el, i) => {
    const done = el.classList.contains('answered');
    const answer = answerOf(el, done);
    if (answer) state.answers[itemKey(stemOf(el), i)] = answer;
    if (isTranslate(el)) return;
    state.total += 1;
    if (done) state.answered += 1;
    if (done && el.querySelector('.quiz-feedback.ok')) state.correct += 1;
  });
  return state;
}

// Chỉ điền những câu chưa làm
export function fillAttempt(root, answers) {
  items(root).forEach((el, i) => {
    const saved = answers?.[itemKey(stemOf(el), i)];
    if (!saved) return;
    if (!isTranslate(el)) { el.quizApply?.(saved); return; }
    const box = el.querySelector('textarea');
    if (box && !box.value) box.value = saved.v || '';
    if (saved.r) revealTranslation(el.querySelector('.quiz-check-btn'));
  });
}

export function revealTranslation(button) {
  const card = button?.closest('.quiz-translate-card');
  if (!card) return;
  const answer = card.querySelector('.quiz-answer-reveal');
  if (answer) answer.style.display = 'block';
  card.querySelector('.quiz-explain')?.classList.add('show');
  button.disabled = true;
  button.textContent = '✅ Đã xem';
}

// Câu vừa trả lời → nội dung ghi vào sổ câu sai (chưa kèm các dấu thời gian, xem saveMistake)
export function mistakeOf(root, q, detail) {
  const index = items(root).indexOf(q);
  const type = q.dataset.type || 'mc', answer = q.dataset.answer || '';
  const html = (text) => { const d = document.createElement('div'); d.textContent = text; return d.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;'); };
  const data = {
    type,
    qNum: String(index + 1),
    sharedHtml: '',
    questionHtml: html(stemOf(q).replace(/^Câu\s*\d+\s*:\s*/, '')).slice(0, 8000),
    explanationHtml: html(q.querySelector('.quiz-explain')?.textContent || '').slice(0, 20000),
  };
  if (type === 'tf') Object.assign(data, { options: ['⭕ Đúng', '❌ Sai'], correctIndex: answer === 't' ? 0 : 1, userIndex: detail.chosen === 't' ? 0 : 1 });
  else if (type === 'fill') Object.assign(data, { options: [], correctText: answer.slice(0, 500), userText: detail.text.slice(0, 500) });
  else Object.assign(data, { options: [...q.querySelectorAll('.quiz-opt')].map((o) => o.textContent.trim().slice(0, 500)), correctIndex: parseInt(answer, 10) - 1, userIndex: parseInt(detail.chosen, 10) - 1 });
  return { key: itemKey(stemOf(q), index), data };
}

// Giáo viên xem bài làm: ghi chú dưới từng câu học viên chưa làm xong, và mở sẵn đáp án các câu dịch
export function noteAnswers(root, answers) {
  items(root).forEach((el, i) => {
    const s = answers?.[itemKey(stemOf(el), i)];
    let text = '⚪ Chưa làm câu này';
    if (isTranslate(el)) {
      el.querySelector('.quiz-answer-reveal')?.style.setProperty('display', 'block');
      el.querySelector('.quiz-explain')?.classList.add('show');
      text = !s?.v ? '⚪ Học viên chưa viết bài dịch' : s.r ? '👀 Học viên đã bấm xem đáp án' : '✍️ Học viên chưa xem đáp án';
    } else if (el.classList.contains('answered')) return;
    else if (s?.t === 'fill' && s.v) text = `✏️ Đang gõ dở (chưa bấm Kiểm tra): “${s.v}”`;
    else if (s?.m?.length) text = `🔗 Mới nối đúng ${s.m.length} cặp`;
    const note = document.createElement('div');
    note.className = 'tq-note';
    note.textContent = text;
    el.append(note);
  });
}
