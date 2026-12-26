import { useEffect, useEffectEvent } from 'react';

// Nghe phím trên cả trang khi component đang hiện
export function useKeydown(handler) {
  const onKey = useEffectEvent(handler);
  useEffect(() => {
    const listener = (e) => onKey(e);
    document.addEventListener('keydown', listener);
    return () => document.removeEventListener('keydown', listener);
  }, []);
}
