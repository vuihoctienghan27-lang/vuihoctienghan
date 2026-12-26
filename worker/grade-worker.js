/* Cloudflare Worker chấm bài viết TOPIK bằng AI (thay Cloud Function khi dự án ở gói Spark).
   - Khoá AI là secret của Worker, KHÔNG bao giờ gửi xuống trình duyệt.
   - Chỉ người đã đăng nhập Firebase (ID token, kiểm bằng khoá công khai của Google) mới gọi được.
   - Chỉ nhận yêu cầu từ tên miền cho phép (ALLOWED_ORIGINS).
   - Giới hạn số lượt / người / ngày bằng KV (binding QUOTA); bỏ binding thì không giới hạn.
   Hai chế độ:
     { q: 51|52, text, config }              → Worker tự dựng prompt, trả { score, feedback }
     { raw: true, systemPrompt, userText, maxTokens } → dùng cho 원고지 câu 53, trả { raw }
   Hướng dẫn triển khai: worker/README.md */

const DAILY_LIMIT = 60;
const DEADLINE_MS = 55000;
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'openai/gpt-oss-120b';
const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';
const OR_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OR_MODEL = 'google/gemini-3.5-flash-lite';

// ── Prompt câu 51/52 (nguồn: public/assets/js/gemini-grader.js) ──
function buildSystemPrompt(config, qNo) {
    var is52 = qNo === 52;
    var parts = ['Bạn chấm bài viết TOPIK II tiếng Hàn câu ' + (is52 ? '52' : '51') + ' (điền vào chỗ trống, mỗi chỗ 5 điểm). LUÔN trả lời bằng tiếng Việt, định dạng JSON.'];
    parts.push('');
    parts.push('=== QUY TẮC VÀNG ===');
    parts.push('');
    parts.push('• Nếu bài làm KHỚP ĐÚNG hoặc đồng nghĩa với đáp án chuẩn được cung cấp (cùng ý, đúng ngữ pháp, đúng văn phong) → cho ĐIỂM TỐI ĐA 5/5. KHÔNG được bịa lỗi hoặc trừ điểm oan.');
    parts.push('• Chỗ trống chỉ là MỘT PHẦN của câu: nội dung viết phải nối trơn với phần chữ đã in trước/sau chỗ trống. Không lặp lại phần đã in sẵn (vd sau chỗ trống đã có "것이 좋다" thì không viết thêm "것이 좋다").');
    parts.push('');
    parts.push('=== VĂN PHONG (QUAN TRỌNG NHẤT) ===');
    parts.push('');
    if (is52) {
        parts.push('CÂU 52 là đoạn văn thuyết minh/nghị luận → TOÀN BỘ dùng văn viết 한다체 (đuôi -(ㄴ/는)다, -이다, -(으)ㄹ 것이다, -기 때문이다, -는 것이 좋다, -아/어야 한다, -(으)ㄹ 수 있다).');
        parts.push('• Đuôi -습니다/-ㅂ니다, -아/어요, -(으)십시오, -ㄹ까요… là SAI văn phong ở câu 52 (đó là văn nói/thư từ). Nếu ý đúng nhưng dùng đuôi này → trừ 1-2 điểm (tối đa 3/5) và ghi rõ "sai văn phong, phải dùng -ㄴ/는다".');
        parts.push('• Văn bản 한다체 thì viết -ㄴ다/-는다 ở câu trần thuật là ĐÚNG, không được coi là thiếu kính ngữ.');
        parts.push('• Câu 52 KHÔNG yêu cầu từ nối liệt kê (첫째/둘째…); KHÔNG trừ điểm vì thiếu chúng. Chỉ cần ý hợp logic với câu trước/sau (vd 왜냐하면 … → kết thúc bằng -기 때문이다; 그러므로 … → -는 것이 좋다/-아/어야 한다).');
        parts.push('• Chỗ trống thường là một mệnh đề/cụm từ, không nhất thiết là câu đầy đủ. Đừng trừ điểm vì "không đủ chủ ngữ" nếu nối đúng với phần chữ đã in.');
    } else {
        parts.push('CÂU 51 là văn bản thực dụng (email/tin nhắn/thông báo/quảng cáo) → văn phong phải KHỚP với phần chữ đã in trong bài.');
        parts.push('• Văn trang trọng 합쇼체: -습니다/-ㅂ니다/-(으)십시오/-겠습니다/-ㅂ니까?/-기 바랍니다/-아/어 주시기 바랍니다 ĐỀU hợp lệ như nhau. -ㅂ니다 dùng sau gốc từ kết thúc bằng NGUYÊN ÂM (바라다 → 바랍니다, 하다 → 합니다). KHÔNG coi -ㅂ니다 là sai.');
        parts.push('• Văn thân mật lịch sự 해요체 (-아/어요, -(으)ㄹ까요?) chỉ đúng khi phần chữ đã in cũng dùng -아/어요 (vd tin nhắn cho bạn bè). Nếu bài in sẵn dùng -습니다 mà học sinh viết -아/어요 (hoặc ngược lại) → trừ 1 điểm vì lệch văn phong.');
        parts.push('• Không dùng 한다체 (-ㄴ/는다) trong văn bản thực dụng: đó là sai văn phong.');
        parts.push('• Chỗ trống có dấu "?" phía sau phải kết thúc bằng đuôi câu hỏi (-ㅂ니까?, -(으)ㄹ까요?, -(으)면 됩니까?, -도 될까요?).');
        parts.push('• Nếu đề cho từ khóa/ngữ pháp bắt buộc: bỏ từ khóa hoặc thay từ khác nghĩa → trừ 1-2 điểm.');
    }
    parts.push('');
    parts.push('QUY TẮC CHÍNH TẢ (chỉ trừ khi SAI THẬT):');
    parts.push('• Chỉ trừ điểm chính tả khi chắc chắn sai (kiểm tra kỹ từng âm tiết). Nếu không chắc, đừng bịa lỗi.');
    parts.push('• Ví dụ đúng: 정리하려고, 드리겠습니다, 있습니다. Sai: 정리하겨고, 드리겟습니다, 있읍니다.');
    parts.push('• Phân biệt: ㅐ vs ㅔ, ㅒ vs ㅖ, ㅘ vs ㅙ, ㅚ vs ㅟ — sai 1 nguyên âm là SAI.');
    parts.push('• Phân biệt: ㄱ/ㄲ/ㅋ, ㄷ/ㄸ/ㅌ, ㅂ/ㅃ/ㅍ, ㅅ/ㅆ, ㅈ/ㅉ/ㅊ — sai phụ âm căng/bật hơi là SAI.');
    parts.push('• Thiếu patchim (받침) hoặc sai patchim → SAI.');
    parts.push('• Nếu câu đúng ý + đúng ngữ pháp nhưng SAI CHÍNH TẢ → tối đa 3/5, phải ghi rõ lỗi chính tả trong nhận xét.');

    if (config.exactAnswers && config.exactAnswers.length) {
        parts.push('');
        parts.push('Đáp án chuẩn (đúng cả ý + ngữ pháp + đuôi câu = 5đ):');
        parts.push(config.exactAnswers.slice(0, 3).join(' | '));
    }
    if (config.stems && config.stems.length) {
        parts.push('Động từ chính: ' + config.stems.join(', '));
    }
    if (config.grammar && config.grammar.length) {
        var labels = config.grammar.map(function(g) { return g.label; }).filter(Boolean);
        if (labels.length) parts.push('Ngữ pháp: ' + labels.join(', '));
    }
    if (config.context && config.context.length) {
        parts.push('Từ vựng bối cảnh: ' + config.context.join(', '));
    }
    if (config.questionPrompt) {
        parts.push('Bối cảnh: ' + config.questionPrompt);
    }
    return parts.join('\n');
}

function buildUserText(text) {
  return 'Học sinh viết: "' + text + '"\n\n' +
    'Phân tích CHI TIẾT: đúng/sai ý chính? đúng/sai ngữ pháp? đúng/sai từ vựng? ' +
    'CÓ LỖI CHÍNH TẢ KHÔNG? (kiểm tra từng âm tiết) ' +
    'đuôi câu có khớp văn phong của câu (51: khớp phần chữ in sẵn; 52: phải là 한다체) không? có nối trơn với phần chữ in sẵn không? ' +
    'so với đáp án chuẩn khác gì?\n' +
    'Nếu có lỗi chính tả, GHI RÕ từ sai và từ đúng trong nhận xét.\n' +
    'Trả lời CHỈ 1 dòng JSON, không thêm gì khác:\n' +
    '{"score":<số 0-5>,"feedback":"<phân tích chi tiết bằng tiếng Việt 3-5 câu>"}';
}

// ── Tiện ích ──
function splitKeys(v) { return String(v || '').split(',').map((s) => s.trim()).filter(Boolean); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function cleanStr(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
function cleanList(v, n, len) {
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).slice(0, n).map((x) => x.slice(0, len)) : [];
}
function sanitizeConfig(c) {
  c = c && typeof c === 'object' ? c : {};
  return {
    exactAnswers: cleanList(c.exactAnswers, 5, 300),
    stems: cleanList(c.stems, 10, 50),
    grammar: Array.isArray(c.grammar) ? c.grammar.slice(0, 10).map((g) => ({ label: cleanStr(g && g.label, 100) })).filter((g) => g.label) : [],
    context: cleanList(c.context, 15, 50),
    questionPrompt: cleanStr(c.questionPrompt, 1500),
  };
}
async function fetchT(url, opts, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctl.signal }); } finally { clearTimeout(t); }
}

// ── CORS ──
function allowedOrigin(req, env) {
  const origin = req.headers.get('Origin') || '';
  const list = splitKeys(env.ALLOWED_ORIGINS);
  return list.includes(origin) ? origin : '';
}
function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function json(obj, status, origin) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...(origin ? corsHeaders(origin) : {}) },
  });
}

// ── Xác thực Firebase ID token (RS256) ──
function b64uToBytes(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function verifyIdToken(token, projectId) {
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new Error('bad token');
  const dec = new TextDecoder();
  const header = JSON.parse(dec.decode(b64uToBytes(parts[0])));
  const claims = JSON.parse(dec.decode(b64uToBytes(parts[1])));
  if (header.alg !== 'RS256' || !header.kid) throw new Error('bad alg');

  const jr = await fetch(JWKS_URL, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!jr.ok) throw new Error('jwks');
  const jwk = ((await jr.json()).keys || []).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('unknown kid');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uToBytes(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('bad signature');

  const now = Math.floor(Date.now() / 1000);
  if (claims.aud !== projectId) throw new Error('bad aud');
  if (claims.iss !== 'https://securetoken.google.com/' + projectId) throw new Error('bad iss');
  if (!claims.sub || typeof claims.sub !== 'string') throw new Error('no sub');
  if (claims.exp <= now - 30) throw new Error('expired');
  if (claims.iat > now + 300) throw new Error('iat');
  return claims.sub;
}

// ── Quota / ngày (giờ Việt Nam) ──
async function consumeQuota(env, uid) {
  if (!env.QUOTA) return true;
  const day = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const k = 'q:' + uid + ':' + day;
  const used = parseInt((await env.QUOTA.get(k)) || '0', 10);
  if (used >= DAILY_LIMIT) return false;
  await env.QUOTA.put(k, String(used + 1), { expirationTtl: 172800 });
  return true;
}

// ── Nhà cung cấp AI: Groq → Gemini → OpenRouter ──
async function callCompat(url, key, model, sys, user, tokenField, maxTok, ms) {
  const body = { model, messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], temperature: 0.3 };
  body[tokenField] = maxTok;
  const r = await fetchT(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) }, ms);
  if (!r.ok) throw new Error('HTTP_' + r.status);
  const d = await r.json();
  const m = d.choices && d.choices[0] && d.choices[0].message;
  if (!m || !m.content) throw new Error('EMPTY');
  return m.content;
}
async function callGemini(key, sys, user, maxTok, ms) {
  const r = await fetchT(GEMINI_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ parts: [{ text: sys + '\n\n' + user }] }], generationConfig: { temperature: 0.3, maxOutputTokens: maxTok } }),
  }, ms);
  if (!r.ok) throw new Error('HTTP_' + r.status);
  const d = await r.json();
  const c = d.candidates && d.candidates[0] && d.candidates[0].content;
  if (!c || !c.parts || !c.parts[0] || !c.parts[0].text) throw new Error('EMPTY');
  return c.parts[0].text;
}
async function callAI(env, sys, user, maxTok) {
  const start = Date.now();
  const attempts = [];
  shuffle(splitKeys(env.GROQ_KEYS)).forEach((k) => attempts.push(['groq', (ms) => callCompat(GROQ_URL, k, GROQ_MODEL, sys, user, 'max_completion_tokens', maxTok, ms)]));
  shuffle(splitKeys(env.GEMINI_KEYS)).forEach((k) => attempts.push(['gemini', (ms) => callGemini(k, sys, user, maxTok, ms)]));
  splitKeys(env.OPENROUTER_KEY).slice(0, 1).forEach((k) => attempts.push(['openrouter', (ms) => callCompat(OR_URL, k, OR_MODEL, sys, user, 'max_tokens', maxTok, ms)]));
  if (!attempts.length) throw new Error('NO_KEYS');
  let last = null;
  for (const [name, run] of attempts) {
    const ms = Math.min(25000, DEADLINE_MS - (Date.now() - start));
    if (ms < 3000) break;
    try { return await run(ms); } catch (e) { last = e; console.warn('[AI] ' + name + ' lỗi: ' + (e && e.message)); }
  }
  throw last || new Error('TIMEOUT');
}
function parseResult(raw) {
  const m = String(raw || '').match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const p = JSON.parse(m[0]);
      return { score: typeof p.score === 'number' ? Math.min(5, Math.max(0, p.score)) : null, feedback: String(p.feedback || p.explanation || p.vietnamese || p.nhan_xet || '') };
    } catch (e) { /* rơi xuống dưới */ }
  }
  return { score: null, feedback: String(raw || '').trim() };
}

export default {
  async fetch(req, env) {
    const origin = allowedOrigin(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: origin ? 204 : 403, headers: origin ? corsHeaders(origin) : {} });
    if (!origin) return json({ error: 'Origin không được phép.' }, 403, '');
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin);

    const m = (req.headers.get('Authorization') || '').match(/^Bearer (.+)$/);
    if (!m) return json({ error: 'Bạn cần đăng nhập để dùng AI chấm điểm.' }, 401, origin);
    let uid;
    try { uid = await verifyIdToken(m[1], env.FIREBASE_PROJECT_ID); }
    catch (e) { return json({ error: 'Phiên đăng nhập hết hạn, vui lòng đăng nhập lại.' }, 401, origin); }

    let body;
    try { body = await req.json(); } catch (e) { return json({ error: 'Dữ liệu không hợp lệ.' }, 400, origin); }
    body = body && typeof body === 'object' ? body : {};

    let sys, user, maxTok, raw = false;
    if (body.raw === true) {
      sys = cleanStr(body.systemPrompt, 12000);
      user = cleanStr(body.userText, 4000);
      maxTok = Math.min(4000, Math.max(200, parseInt(body.maxTokens, 10) || 1500));
      raw = true;
      if (!sys || !user) return json({ error: 'Thiếu nội dung.' }, 400, origin);
    } else {
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text) return json({ error: 'Bài làm trống.' }, 400, origin);
      if (text.length > 1000) return json({ error: 'Bài làm quá dài (tối đa 1000 ký tự).' }, 400, origin);
      const q = body.q === 52 ? 52 : 51;
      sys = buildSystemPrompt(sanitizeConfig(body.config), q);
      user = buildUserText(text);
      maxTok = 1200;
    }

    try {
      if (!(await consumeQuota(env, uid))) return json({ error: 'Bạn đã dùng hết ' + DAILY_LIMIT + ' lượt chấm AI hôm nay. Hãy quay lại vào ngày mai nhé!' }, 429, origin);
    } catch (e) { return json({ error: 'Lỗi máy chủ, thử lại sau.' }, 500, origin); }

    try {
      const out = await callAI(env, sys, user, maxTok);
      return json(raw ? { raw: out } : parseResult(out), 200, origin);
    } catch (e) {
      console.error('[AI] Tất cả nhà cung cấp lỗi', e && e.message);
      return json({ error: 'AI đang quá tải, vui lòng thử lại sau ít phút.' }, 502, origin);
    }
  },
};
