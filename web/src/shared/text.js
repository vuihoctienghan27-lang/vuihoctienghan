// HTML → chữ thuần. DOMParser không chạy script và không tải ảnh, khác với gán innerHTML.
export function plain(html) {
  const s = String(html ?? '');
  return /[<&]/.test(s) ? new DOMParser().parseFromString(s, 'text/html').body.textContent : s;
}
