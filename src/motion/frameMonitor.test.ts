import { describe, it, expect, vi } from 'vitest';
import { createFrameMonitor } from './frameMonitor';

function run(frameMs: number) {
  let t = 0;
  const q: FrameRequestCallback[] = [];
  const onSlow = vi.fn();
  const m = createFrameMonitor({ raf: (cb) => q.push(cb), caf: () => {}, now: () => t, onSlow });
  m.start();
  for (let i = 0; i < 400; i++) {
    t += frameMs;
    q.splice(0).forEach((cb) => cb(t));
  }
  return onSlow;
}

describe('frame monitor', () => {
  it('stays quiet at 60 fps', () => expect(run(16.7)).not.toHaveBeenCalled());
  it('reports once at 30 fps', () => expect(run(33.3)).toHaveBeenCalledTimes(1));
  it('a pause (hidden tab) restarts the sample instead of counting as slow', () => {
    let t = 0;
    const q: FrameRequestCallback[] = [];
    const onSlow = vi.fn();
    const m = createFrameMonitor({ raf: (cb) => q.push(cb), caf: () => {}, now: () => t, onSlow });
    m.start();
    for (let i = 0; i < 400; i++) {
      t += i === 60 ? 3000 : 16.7;
      q.splice(0).forEach((cb) => cb(t));
    }
    expect(onSlow).not.toHaveBeenCalled();
  });

  it('ignores a slow first half-second while the page settles', () => {
    let t = 0;
    const q: FrameRequestCallback[] = [];
    const onSlow = vi.fn();
    const m = createFrameMonitor({ raf: (cb) => q.push(cb), caf: () => {}, now: () => t, onSlow });
    m.start();
    for (let i = 0; i < 400; i++) {
      t += t < 500 ? 100 : 16.7;
      q.splice(0).forEach((cb) => cb(t));
    }
    expect(onSlow).not.toHaveBeenCalled();
  });
});
