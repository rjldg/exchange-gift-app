export const SPIN_DURATION_MS = 5500;
export const SPIN_TURNS = 6;

export function easeOutQuart(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 4;
}

export function rotationAt(
  from: number,
  to: number,
  elapsed: number,
  duration: number,
): number {
  if (duration <= 0) return to;
  const t = Math.max(0, Math.min(1, elapsed / duration));
  return from + (to - from) * easeOutQuart(t);
}

export interface AnimateSpinOptions {
  from: number;
  to: number;
  durationMs: number;
  onFrame(deg: number): void;
  onDone(): void;
  raf?: (cb: FrameRequestCallback) => number;
  caf?: (id: number) => void;
  now?: () => number;
}

export function animateSpin(options: AnimateSpinOptions): () => void {
  const { from, to, durationMs, onFrame, onDone } = options;

  if (durationMs <= 0) {
    onFrame(to);
    onDone();
    return () => {};
  }

  const raf = options.raf ?? ((cb: FrameRequestCallback) => window.requestAnimationFrame(cb));
  const caf = options.caf ?? ((id: number) => window.cancelAnimationFrame(id));
  const now = options.now ?? (() => performance.now());

  const start = now();
  let cancelled = false;
  let rafId = 0;

  const step: FrameRequestCallback = () => {
    if (cancelled) return;
    const elapsed = now() - start;
    if (elapsed >= durationMs) {
      onFrame(to);
      onDone();
      return;
    }
    onFrame(rotationAt(from, to, elapsed, durationMs));
    rafId = raf(step);
  };

  rafId = raf(step);

  return () => {
    if (cancelled) return;
    cancelled = true;
    caf(rafId);
  };
}
