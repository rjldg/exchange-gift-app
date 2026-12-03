import { useEffect, useState } from 'react';

const TV_QUERY = '(orientation: landscape) and (min-width: 900px)';

function readLayout(): 'tv' | 'phone' {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'tv';
  }
  return window.matchMedia(TV_QUERY).matches ? 'tv' : 'phone';
}

export function useLayout(): 'tv' | 'phone' {
  const [layout, setLayout] = useState<'tv' | 'phone'>(readLayout);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(TV_QUERY);
    const update = () => setLayout(mql.matches ? 'tv' : 'phone');
    update();

    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', update);
      return () => mql.removeEventListener('change', update);
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(update);
      return () => mql.removeListener(update);
    }
  }, []);

  return layout;
}
