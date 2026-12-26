import { useEffect, useRef, useState } from 'react';
import { translate } from '../shared/translate.js';

export { translate };

// Dịch lần lượt các câu ví dụ đang hiện, câu nào xong hiện câu đó. Mở thêm nghĩa thì chỉ dịch câu mới.
export function useTranslations(examples) {
  const [done, setDone] = useState({});
  const asked = useRef(new Set());
  const key = examples.map((x) => x.ko).join('\n');
  useEffect(() => {
    let stale = false;
    (async () => {
      for (const { ko, vi } of examples) {
        if (stale) return;
        if (asked.current.has(ko)) continue;
        const text = vi || await translate(ko);
        if (stale) return;
        asked.current.add(ko);
        if (text) setDone((d) => ({ ...d, [ko]: text }));
      }
    })();
    return () => { stale = true; };
  }, [key]);
  return done;
}
