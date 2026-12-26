import { useEffect, useState } from 'react';
import { translate } from '../shared/translate.js';

export { translate };

// Dịch lần lượt từng câu ví dụ, câu nào xong hiện câu đó
export function useTranslations(view) {
  const [done, setDone] = useState({});
  useEffect(() => {
    let stale = false;
    (async () => {
      for (const { ko, vi } of view.senses.flatMap((s) => s.examples)) {
        if (stale) return;
        const text = vi || await translate(ko);
        if (!stale && text) setDone((d) => ({ ...d, [ko]: text }));
      }
    })();
    return () => { stale = true; };
  }, [view]);
  return done;
}
