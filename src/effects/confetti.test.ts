import confetti from 'canvas-confetti';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { burst } from './confetti';

const lastCount = () => (vi.mocked(confetti).mock.calls.at(-1)?.[0] as { particleCount: number }).particleCount;

describe('confetti follows the motion mode', () => {
  afterEach(() => {
    delete document.documentElement.dataset.motion;
    vi.mocked(confetti).mockClear();
  });

  it('full motion uses the whole burst', () => {
    burst('gift', ['#ffffff']);
    expect(lastCount()).toBe(120);
  });

  it('lite halves it', () => {
    document.documentElement.dataset.motion = 'lite';
    burst('gift', ['#ffffff']);
    expect(lastCount()).toBe(60);
  });

  it('reduced keeps a small burst and drops sparkles', () => {
    document.documentElement.dataset.motion = 'reduced';
    burst('gift', ['#ffffff']);
    expect(lastCount()).toBe(30);
    vi.mocked(confetti).mockClear();
    burst('sparkle', ['#ffffff'], { x: 0.5, y: 0.5 });
    expect(confetti).not.toHaveBeenCalled();
  });
});
