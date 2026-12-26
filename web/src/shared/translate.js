const cache = new Map();

// Google dịch. Mặc định Hàn → Việt; tài khoản giao diện Indonesia (ui-i18n.js) → tiếng Indonesia. Lỗi mạng → chuỗi rỗng.
export function translate(text, from = 'ko', to = localStorage.getItem('uiLang') === 'id' ? 'id' : 'vi') {
  if (!text) return Promise.resolve('');
  const key = `${from}>${to}:${text}`;
  if (!cache.has(key)) {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`;
    cache.set(key, fetch(url).then((r) => r.json())
      .then((data) => (data[0] || []).map((s) => s[0]).filter(Boolean).join(''))
      .catch(() => { cache.delete(key); return ''; }));
  }
  return cache.get(key);
}
