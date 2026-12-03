import { useEffect } from 'react';

// Keeps the TV or laptop screen from sleeping mid-party. It's a nice-to-have: when the browser
// lacks the API or says no, the game simply runs without it and nobody is shown an error.
export function useWakeLock(active: boolean, nav: Navigator = navigator, doc: Document = document): void {
  useEffect(() => {
    const wakeLock = nav.wakeLock;
    if (!active || !wakeLock || typeof wakeLock.request !== 'function') return;
    let sentinel: WakeLockSentinel | null = null;
    let stopped = false;

    const acquire = async () => {
      if (doc.visibilityState !== 'visible' || (sentinel && !sentinel.released)) return;
      try {
        const next = await wakeLock.request('screen');
        if (stopped) void next.release().catch(() => {});
        else sentinel = next;
      } catch {
        // Refused (battery saver, policy): carry on without it.
      }
    };
    // Browsers drop the lock whenever the tab is hidden, so ask again on return.
    const onVisibility = () => void acquire();

    void acquire();
    doc.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      doc.removeEventListener('visibilitychange', onVisibility);
      if (sentinel && !sentinel.released) void sentinel.release().catch(() => {});
    };
  }, [active, nav, doc]);
}
