/* Đăng nhập lại không được đè tên người dùng tự đặt (auth.js → recordLogin).
   Chạy: node tests/login-name.test.js */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

function load(saved) {
  const writes = [];
  const ref = {
    get: async () => ({ exists: !!saved, data: () => saved }),
    set: async (data, opts) => { writes.push({ data, opts }); },
  };
  const db = { settings() {}, collection: () => ({ doc: () => ref }) };
  const window = { AccessGate: true };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../public/auth.js'), 'utf8'), {
    window, console, localStorage: { getItem: () => null, setItem() {} },
    document: { getElementById: () => null },
    firebase: { initializeApp() {}, auth: () => ({ onAuthStateChanged() {} }), firestore: () => db },
  });
  return { recordLogin: window.recordLogin, writes };
}

(async () => {
  const user = { uid: 'u', displayName: 'Tên Google' };
  const cases = [[{ fullName: 'Tên tự đặt' }, undefined], [{ fullName: '' }, 'Tên Google'], [null, 'Tên Google']];
  for (const [saved, expected] of cases) {
    const { recordLogin, writes } = load(saved);
    await recordLogin(user);
    assert.equal(writes.length, 1);
    assert.equal(writes[0].data.fullName, expected);
    assert.ok(writes[0].data.lastLoginAt && writes[0].opts.merge);
  }
  const long = load(null);
  await long.recordLogin({ uid: 'u', displayName: 'x'.repeat(100) });
  assert.equal(long.writes[0].data.fullName.length, 60); // rules giới hạn 60 ký tự
  console.log('login-name: OK');
})().catch((e) => { console.error(e); process.exit(1); });
