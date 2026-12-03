import { describe, it, expect, vi } from 'vitest';
import { spinRateSchedule, setMotionRate, pulseClass } from './motion';

describe('motion', () => {
  it('speeds up then eases back over a spin', () => {
    expect(spinRateSchedule(5500)).toEqual([
      { atMs: 0, rate: 4 },
      { atMs: 3300, rate: 2.2 },
      { atMs: 5500, rate: 1 },
    ]);
    expect(spinRateSchedule(0)).toEqual([{ atMs: 0, rate: 1 }]);
  });

  it('changes the playback rate of backdrop and lit-wheel animations only', () => {
    document.body.innerHTML =
      '<div class="backdrop"><div class="bd-layer"><i id="a"></i></div></div><svg data-lit="false"><circle class="wheel-light" id="b"/></svg>';
    const a = { updatePlaybackRate: vi.fn() };
    const b = { updatePlaybackRate: vi.fn() };
    (document.getElementById('a') as unknown as { getAnimations: () => unknown[] }).getAnimations = () => [a];
    (document.getElementById('b') as unknown as { getAnimations: () => unknown[] }).getAnimations = () => [b];
    setMotionRate(document, 4);
    expect(a.updatePlaybackRate).toHaveBeenCalledWith(4);
    expect(b.updatePlaybackRate).not.toHaveBeenCalled();
    document.body.innerHTML = '';
  });

  it('pulses a class for a set time', () => {
    vi.useFakeTimers();
    const el = document.createElement('div');
    pulseClass(el, 'stage--land', 1100);
    expect(el.classList.contains('stage--land')).toBe(true);
    vi.advanceTimersByTime(1100);
    expect(el.classList.contains('stage--land')).toBe(false);
    vi.useRealTimers();
  });

  it('a second pulse restarts the timer instead of ending early', () => {
    vi.useFakeTimers();
    const el = document.createElement('div');
    pulseClass(el, 'stage--alarm', 2300);
    vi.advanceTimersByTime(2000);
    pulseClass(el, 'stage--alarm', 2300);
    vi.advanceTimersByTime(500);
    expect(el.classList.contains('stage--alarm')).toBe(true);
    vi.advanceTimersByTime(1800);
    expect(el.classList.contains('stage--alarm')).toBe(false);
    vi.useRealTimers();
  });
});
