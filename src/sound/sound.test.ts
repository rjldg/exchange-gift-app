import { describe, it, expect, vi } from 'vitest';
import { createSoundEngine, type AudioContextLike } from './sound';

function fakeContext() {
  const param = () => ({
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  const made = { osc: 0 };
  const ctx = {
    currentTime: 0,
    state: 'suspended',
    destination: {},
    resume: vi.fn(async () => {}),
    createOscillator: () => {
      made.osc++;
      return { type: 'sine', frequency: param(), connect: vi.fn((n) => n), start: vi.fn(), stop: vi.fn() };
    },
    createGain: () => ({ gain: param(), connect: vi.fn((n) => n) }),
  } as unknown as AudioContextLike;
  return { ctx, made };
}

describe('sound', () => {
  it('makes no sound while muted', () => {
    const { ctx, made } = fakeContext();
    const s = createSoundEngine({ createContext: () => ctx });
    s.setMuted(true);
    s.tick();
    s.land();
    s.stolen();
    s.celebrate();
    expect(made.osc).toBe(0);
    expect(s.muted).toBe(true);
  });
  it('plays every effect when unmuted', () => {
    for (const fx of ['tick', 'land', 'stolen', 'celebrate'] as const) {
      const { ctx, made } = fakeContext();
      createSoundEngine({ createContext: () => ctx })[fx]();
      expect(made.osc).toBeGreaterThan(0);
    }
  });
  it('throttles ticks closer than 30 ms', () => {
    let t = 0;
    const { ctx, made } = fakeContext();
    const s = createSoundEngine({ createContext: () => ctx, now: () => t });
    s.tick();
    t = 10;
    s.tick();
    expect(made.osc).toBe(1);
    t = 40;
    s.tick();
    expect(made.osc).toBe(2);
  });
  it('unlock resumes a suspended context', () => {
    const { ctx } = fakeContext();
    createSoundEngine({ createContext: () => ctx }).unlock();
    expect(ctx.resume).toHaveBeenCalled();
  });
  it('is silent, not broken, without browser audio', () => {
    const s = createSoundEngine({ createContext: () => null });
    expect(() => {
      s.unlock();
      s.tick();
      s.land();
      s.stolen();
      s.celebrate();
    }).not.toThrow();
  });
});
