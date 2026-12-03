export interface FrameMonitorOptions {
  raf: (cb: FrameRequestCallback) => number;
  caf: (id: number) => void;
  now: () => number;
  sampleFrames?: number;
  minFps?: number;
  onSlow: () => void;
}

// Watches a short run of frames and reports once if the device can't keep a smooth frame rate.
// The first half-second is skipped because pages are busy settling right after they load.
export function createFrameMonitor({
  raf,
  caf,
  now,
  sampleFrames = 90,
  minFps = 45,
  onSlow,
}: FrameMonitorOptions): { start(): void; stop(): void } {
  let pending: number | null = null;
  let startedAt = 0;
  let sampleStart: number | null = null;
  let frames = 0;
  let lastFrame = 0;

  const tick = () => {
    pending = null;
    const t = now();
    // A long gap means the tab was hidden or the window covered, not a slow device: start the sample again.
    if (sampleStart !== null && t - lastFrame > 250) {
      sampleStart = t;
      frames = 0;
    }
    lastFrame = t;
    if (t - startedAt < 500) {
      pending = raf(tick);
      return;
    }
    if (sampleStart === null) {
      sampleStart = t;
      pending = raf(tick);
      return;
    }
    frames++;
    if (frames < sampleFrames) {
      pending = raf(tick);
      return;
    }
    const fps = (frames * 1000) / Math.max(1, t - sampleStart);
    if (fps < minFps) onSlow();
  };

  return {
    start() {
      if (pending !== null) return;
      startedAt = now();
      sampleStart = null;
      frames = 0;
      pending = raf(tick);
    },
    stop() {
      if (pending !== null) caf(pending);
      pending = null;
    },
  };
}
