// Nội dung ngữ pháp lưu nhiều kiểu: HTML soạn sẵn, JSON { meaning, rules, examples, notes, quiz }, hoặc JSON dán từ Gemini → luôn trả về HTML
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const NOTHING = '<div style="text-align:center;color:#94a3b8;padding:20px;">Chưa có nội dung chi tiết cho mục này.</div>';
const structured = (x) => x.meaning || x.rules || x.examples || x.quiz;
const list = (...values) => { const v = values.find(Boolean); return Array.isArray(v) ? v : []; };

// "Tiêu đề: nội dung" → in đậm tiêu đề; **chữ** → in đậm
function line(text) {
  if (text.includes('**')) return text.split(/\*\*(.*?)\*\*/).map((part, i) => (i % 2 ? `<strong>${esc(part)}</strong>` : esc(part))).join('');
  const at = text.indexOf(':');
  return at > 0 && at <= 55 ? `<strong>${esc(text.slice(0, at).trim())}:</strong> ${esc(text.slice(at + 1).trim())}` : esc(text);
}
function block(text) {
  let html = '', open = false;
  for (const l of String(text).split('\n').map((x) => x.trim()).filter(Boolean)) {
    const item = /^[-•*] /.test(l);
    if (item !== open) { html += item ? '<ul>' : '</ul>'; open = item; }
    html += item ? `<li>${line(l.slice(2).trim())}</li>` : `<p>${line(l)}</p>`;
  }
  return html + (open ? '</ul>' : '');
}

function question(q, i) {
  const type = q.type || 'mc';
  const wrap = (answer, body, stem = q.question) => `<div class="quiz-q" data-type="${type}"${answer === null ? '' : ` data-answer="${esc(answer)}"`}><div class="quiz-stem">Câu ${i + 1}: ${esc(stem)}</div>${body}`
    + `${q.explain ? `<div class="quiz-explain">${esc(q.explain)}</div>` : ''}<div class="quiz-feedback"></div></div>`;
  if (type === 'mc') return wrap(q.answer || 1, `<div class="quiz-opts">${list(q.options, q.opts).map((o, k) => `<button class="quiz-opt" data-v="${k + 1}">${esc(o)}</button>`).join('')}</div>`);
  if (type === 'fill') return wrap(q.answer, '<div class="quiz-fill"><input type="text" placeholder="Nhập đáp án..."><button class="quiz-check-btn">Kiểm tra</button></div>');
  if (type === 'tf') return wrap([true, 't', 'đúng'].includes(q.answer) ? 't' : 'f', '<div class="quiz-tf"><button data-v="t">⭕ Đúng</button><button data-v="f">❌ Sai</button></div>');
  if (type !== 'match') return '';
  const pairs = list(q.pairs);
  const right = pairs.map((p, k) => ({ text: p.right, pair: k + 1 }));
  if (right.length > 1) right.push(right.shift()); // lệch một ô, để đáp án không nằm ngang hàng
  const cell = (side, pair, text) => `<div class="quiz-match-item" data-side="${side}" data-pair="${pair}">${esc(text)}</div>`;
  return wrap(null, `<div class="quiz-match">${pairs.map((p, k) => cell('l', k + 1, p.left) + cell('r', right[k].pair, right[k].text)).join('')}</div>`, q.question || 'Nối cặp tương ứng:');
}

function fromData(g) {
  const meaning = g.meaning || g.desc || g.definition, notes = g.notes || g.note;
  const rules = list(g.rules, g.combinations), examples = list(g.examples), quiz = list(g.quiz, g.quizzes);
  const colors = ['', ' blue', ' green', ' orange', ' red'];
  return [
    meaning && `<h3>1. Ý nghĩa &amp; Cách dùng</h3>${block(meaning)}`,
    rules.length > 0 && `<h3>2. Quy tắc chia / Kết hợp</h3><table><tr><th>Trường hợp</th><th>Dạng kết hợp</th><th>Ví dụ</th></tr>${rules.map((r, i) => (
      `<tr><td><span class="g-tag${i % 2 ? ' green' : ''}">${esc(r.condition || r.type)}</span></td><td><strong>${esc(r.combine || r.form)}</strong></td><td>${esc(r.example)}</td></tr>`)).join('')}</table>`,
    examples.length > 0 && `<h3>3. Ví dụ minh họa</h3>${examples.map((x, i) => (
      `<div class="ex-box${colors[i % 5]}"><div class="ex-label">💡 Ví dụ:</div><div class="ex-text"><strong>${esc(x.kr || x.korean)}</strong><br><span class="ex-trans">${esc(x.vi || x.vietnamese || x.trans)}</span></div></div>`)).join('')}`,
    notes && `<h3>4. Lưu ý &amp; So sánh</h3>${block(notes)}`,
    quiz.length > 0 && `<div class="quiz-section"><h3>📝 Bài tập kiểm tra</h3>${quiz.map(question).join('')}<div class="quiz-score"></div></div>`,
  ].filter(Boolean).join('');
}

function repair(html) {
  let s = html;
  // JSON hỏng nên không đọc được: lấy riêng phần content
  if (s.includes('"korean"') && s.includes('"content"')) {
    const body = s.slice(s.indexOf('"content"') + 9).match(/^\s*:\s*"([\s\S]*)$/);
    if (body) s = body[1].replace(/"\s*\}?\s*\]?$/, '').replace(/\\"/g, '"');
  }
  // Gemini hay quên đóng khung ví dụ, khiến các khung lồng vào nhau
  const count = (re) => (s.match(re) || []).length;
  if (/class=["']ex-box/.test(s) && count(/<div\b/g) > count(/<\/div>/g)) {
    let first = true;
    s = s.replace(/<div\s+class=["']ex-box[^"']*["']>/g, (tag) => { const fixed = first ? tag : `</div></div>${tag}`; first = false; return fixed; });
    const quiz = /<div\s+class=["']quiz-section["']>/;
    s = quiz.test(s) ? s.replace(quiz, '</div></div><div class="quiz-section">') : `${s}</div></div>`;
  }
  return s;
}

// Để đưa vào khung soạn: trống nếu mục chưa có nội dung
export function editableHtml(g) {
  if (structured(g)) return fromData(g);
  let html = String(g.contentHtml || g.content || '').trim();
  if (/^[{[]/.test(html)) {
    try {
      const data = [JSON.parse(html)].flat()[0];
      if (data && structured(data)) return fromData(data);
      html = data?.content || data?.contentHtml || html;
    } catch { /* không phải JSON hợp lệ: repair lo tiếp */ }
  }
  return repair(html);
}
export const grammarHtml = (g) => editableHtml(g) || NOTHING;

// Bài tập JSON (prompts.js) → đề tương tác. Tên lớp và nội dung .quiz-stem dùng để nhận diện câu đã làm, xem quizAttempt.js
const DIRECTION = { vi2kr: ' (Việt → Hàn)', kr2vi: ' (Hàn → Việt)' };
const translation = (q, i) => `<div class="quiz-translate-card"><div class="quiz-stem">Câu ${i + 1}${DIRECTION[q.direction] || ''}: ${esc(q.question)}</div>`
  + '<div class="quiz-fill"><textarea class="quiz-translate-input" placeholder="Nhập bản dịch của bạn..."></textarea><button class="quiz-check-btn" onclick="window.revealTranslateAnswer(this)">💡 Xem đáp án</button></div>'
  + `<div class="quiz-answer-reveal" style="display:none;">📖 Đáp án tham khảo: <strong>${esc(q.answer)}</strong></div>${q.explain ? `<div class="quiz-explain">${esc(q.explain)}</div>` : ''}</div>`;
export const exerciseHtml = (questions) => `<div class="grammar-content"><div class="quiz-section"><h3>📝 Bài tập tương tác</h3>${questions.map((q, i) => (q.type === 'translate' ? translation : question)(q, i)).join('')}<div class="quiz-score"></div></div></div>`;
