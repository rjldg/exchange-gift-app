import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createFrameMonitor } from './frameMonitor';

export type MotionMode = 'full' | 'lite' | 'reduced';

interface MotionModeValue {
  mode: MotionMode;
  checkNow(): void;
}

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';

// Screens rendered on their own (as in tests) get full motion and nothing to check.
const MotionModeContext = createContext<MotionModeValue>({ mode: 'full', checkNow: () => {} });

function prefersReduced(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(REDUCE_QUERY).matches;
}

export function MotionModeProvider({ children }: { children: ReactNode }) {
  const [reduced, setReduced] = useState(prefersReduced);
  const [slow, setSlow] = useState(false);
  const slowRef = useRef(false);
  const monitorRef = useRef<{ start(): void; stop(): void } | null>(null);

  // Follows the device setting live, so turning "reduce motion" on takes effect straight away.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(REDUCE_QUERY);
    const update = () => setReduced(mql.matches);
    update();
    mql.addEventListener?.('change', update);
    return () => mql.removeEventListener?.('change', update);
  }, []);

  // Once a device has proved slow, it stays in lite mode for the rest of the visit.
  const checkNow = useCallback(() => {
    if (slowRef.current) return;
    monitorRef.current?.stop();
    const monitor = createFrameMonitor({
      raf: (cb) => window.requestAnimationFrame(cb),
      caf: (id) => window.cancelAnimationFrame(id),
      now: () => performance.now(),
      onSlow: () => {
        slowRef.current = true;
        setSlow(true);
      },
    });
    monitorRef.current = monitor;
    monitor.start();
  }, []);

  useEffect(() => {
    checkNow();
    return () => monitorRef.current?.stop();
  }, [checkNow]);

  const mode: MotionMode = reduced ? 'reduced' : slow ? 'lite' : 'full';

  useLayoutEffect(() => {
    document.documentElement.dataset.motion = mode;
  }, [mode]);

  return <MotionModeContext.Provider value={{ mode, checkNow }}>{children}</MotionModeContext.Provider>;
}

export function useMotionMode(): MotionModeValue {
  return useContext(MotionModeContext);
}
