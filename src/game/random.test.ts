import { describe, it, expect, vi } from 'vitest';
import { randomIndex } from './random';

describe('randomIndex', () => {
  it('stays in range', () => {
    for (const n of [1, 2, 7, 25, 60]) {
      for (let i = 0; i < 1000; i++) {
        const r = randomIndex(n);
        expect(Number.isInteger(r) && r >= 0 && r < n).toBe(true);
      }
    }
  });
  it('rejects bad sizes', () => {
    expect(() => randomIndex(0)).toThrow(RangeError);
    expect(() => randomIndex(2.5)).toThrow(RangeError);
  });
  it('is roughly uniform', () => {
    const c = Array(6).fill(0);
    for (let i = 0; i < 60000; i++) c[randomIndex(6)]++;
    c.forEach((x) => expect(Math.abs(x - 10000)).toBeLessThan(1000));
  });
  it('uses the crypto generator', () => {
    const spy = vi.spyOn(crypto, 'getRandomValues');
    randomIndex(5);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});
