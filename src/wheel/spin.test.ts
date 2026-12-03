import { describe, it, expect, vi } from 'vitest';
import { easeOutQuart, rotationAt, animateSpin } from './spin';

describe('spin', () => {
  it('eases from 0 to 1 without going backwards', () => {
    expect(easeOutQuart(0)).toBe(0);
    expect(easeOutQuart(1)).toBe(1);
    for (let t = 0; t < 1; t += 0.01) {
      expect(easeOutQuart(t + 0.01)).toBeGreaterThanOrEqual(easeOutQuart(t));
    }
  });
  it('interpolates, front-loads the motion, and clamps', () => {
    expect(rotationAt(0, 1000, 0, 5500)).toBe(0);
    expect(rotationAt(0, 1000, 2750, 5500)).toBeGreaterThan(900);
    expect(rotationAt(0, 1000, 9999, 5500)).toBe(1000);
  });
  it('finishes synchronously with zero duration', () => {
    const onFrame = vi.fn(), onDone = vi.fn();
    animateSpin({ from: 0, to: 720, durationMs: 0, onFrame, onDone });
    expect(onFrame).toHaveBeenLastCalledWith(720);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('drives frames to the end, and stops when cancelled', () => {
    let t = 0;
    const queue: FrameRequestCallback[] = [];
    const raf = (cb: FrameRequestCallback) => queue.push(cb);
    const flush = () => {
      t += 100;
      queue.splice(0).forEach((cb) => cb(t));
    };
    const onDone = vi.fn(), frames: number[] = [];
    animateSpin({ from: 0, to: 360, durationMs: 1000, onFrame: (d) => frames.push(d), onDone, raf, caf: () => {}, now: () => t });
    for (let i = 0; i < 12; i++) flush();
    expect(frames.at(-1)).toBe(360);
    expect(onDone).toHaveBeenCalledTimes(1);

    const onDone2 = vi.fn();
    const cancel = animateSpin({ from: 0, to: 360, durationMs: 1000, onFrame: () => {}, onDone: onDone2, raf, caf: () => {}, now: () => t });
    flush();
    cancel();
    for (let i = 0; i < 12; i++) flush();
    expect(onDone2).not.toHaveBeenCalled();
  });
});
