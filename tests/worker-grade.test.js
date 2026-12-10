// Kiểm tra Cloudflare Worker chấm AI (worker/grade-worker.js): CORS, xác thực token, quota, prompt 51/52.
// Chạy: node tests/worker-grade.test.js
const fs = require('fs'), path = require('path'), assert = require('assert'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '../worker/grade-worker.js'), 'utf8').replace('export default', 'module.exports =');
const mod = { exports: {} };
new Function('module', src)(mod);
const worker = mod.exports;

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = Object.assign(publicKey.export({ format: 'jwk' }), { kid: 'k1', alg: 'RS256', use: 'sig' });
const b64u = (b) => Buffer.from(b).toString('base64url');
function token(over, kid) {
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'RS256', kid: kid || 'k1', typ: 'JWT' }));
  const p = b64u(JSON.stringify(Object.assign({ aud: 'proj', iss: 'https://securetoken.google.com/proj', sub: 'user1', iat: now, exp: now + 3600 }, over)));
  const sig = crypto.sign('RSA-SHA256', Buffer.from(h + '.' + p), privateKey);
  return h + '.' + p + '.' + b64u(sig);
}

let lastAI = null;
global.fetch = async (url, opts) => {
  if (String(url).includes('securetoken')) return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  lastAI = JSON.parse(opts.body);
  return new Response(JSON.stringify({ choices: [{ message: { content: '{"score":3,"feedback":"ok"}' } }] }), { status: 200 });
};
const kv = {}; 
const env = { FIREBASE_PROJECT_ID: 'proj', ALLOWED_ORIGINS: 'https://site.test', GROQ_KEYS: 'g1', QUOTA: { get: async (k) => kv[k] || null, put: async (k, v) => { kv[k] = v; } } };
const call = (body, tk, origin) => worker.fetch(new Request('https://w.test/', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin === undefined ? 'https://site.test' : origin, Authorization: tk ? 'Bearer ' + tk : '' }, body: JSON.stringify(body) }), env);

(async () => {
  let r = await call({ q: 52, text: '가' }, token(), 'https://evil.test'); assert.strictEqual(r.status, 403);
  r = await call({ q: 52, text: '가' }, null); assert.strictEqual(r.status, 401);
  r = await call({ q: 52, text: '가' }, token({ aud: 'other' })); assert.strictEqual(r.status, 401);
  r = await call({ q: 52, text: '가' }, token({ exp: 1 })); assert.strictEqual(r.status, 401);
  r = await call({ q: 52, text: '가' }, token().slice(0, -4) + 'AAAA'); assert.strictEqual(r.status, 401);

  r = await call({ q: 52, text: '표정이 밝아지기 때문이다.', config: { exactAnswers: ['x'] } }, token());
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get('Access-Control-Allow-Origin'), 'https://site.test');
  assert.deepStrictEqual(await r.json(), { score: 3, feedback: 'ok' });
  assert.ok(lastAI.messages[0].content.includes('한다체') && lastAI.messages[0].content.includes('CÂU 52'));
  r = await call({ q: 51, text: '고맙습니다' }, token());
  assert.ok(lastAI.messages[0].content.includes('CÂU 51 là văn bản thực dụng'));

  r = await call({ raw: true, systemPrompt: 'S', userText: 'U', maxTokens: 99999 }, token());
  assert.deepStrictEqual(await r.json(), { raw: '{"score":3,"feedback":"ok"}' });
  assert.strictEqual(lastAI.max_completion_tokens, 4000);

  for (let i = 0; i < 70; i++) r = await call({ q: 51, text: 'a' }, token());
  assert.strictEqual(r.status, 429);
  console.log('worker-grade: OK');
})().catch((e) => { console.error(e); process.exit(1); });
