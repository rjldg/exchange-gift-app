import { describe, it, expect } from 'vitest';
import { sliceColorIndexes, indexAtPointer, targetRotation, labelFontSize, slicePath } from './geometry';

describe('geometry', () => {
  it('cycles colours', () => expect(sliceColorIndexes(7, 5)).toEqual([0, 1, 2, 3, 4, 0, 1]));
  it('never repeats a colour next door, including last→first', () => {
    for (let n = 2; n <= 80; n++) {
      const c = sliceColorIndexes(n, 5);
      c.forEach((x, i) => expect(x).not.toBe(c[(i + 1) % n]));
    }
  });
  it('one slice is colour 0', () => expect(sliceColorIndexes(1, 5)).toEqual([0]));
  it('reads the slice under the pointer', () => {
    expect(indexAtPointer(-1, 4)).toBe(0);
    expect(indexAtPointer(1, 4)).toBe(3);
    expect(indexAtPointer(-91, 4)).toBe(1);
  });
  it('lands exactly on the requested slice after at least 5 full turns', () => {
    for (const n of [1, 2, 3, 25, 60]) {
      for (let i = 0; i < n; i++) {
        for (const offset of [0.2, 0.5, 0.8]) {
          for (const cur of [0, 123.4, 3605]) {
            const r = targetRotation(cur, i, n, { turns: 6, offset });
            expect(indexAtPointer(r, n)).toBe(i);
            expect(r - cur).toBeGreaterThanOrEqual(360 * 5);
          }
        }
      }
    }
  });
  it('sizes labels for 25 players and shrinks for crowds and long names', () => {
    expect(labelFontSize('Jasmine', 25)).toBeCloseTo(43.98, 1);
    expect(labelFontSize('Ana', 60)).toBeLessThan(labelFontSize('Ana', 25));
    expect(labelFontSize('Maximiliana Rosa', 10)).toBeLessThan(labelFontSize('Ana', 10));
    for (let n = 1; n <= 80; n++) {
      for (const l of ['A', 'Ana', 'x'.repeat(24)]) {
        const f = labelFontSize(l, n);
        expect(f).toBeGreaterThanOrEqual(14);
        expect(f).toBeLessThanOrEqual(140);
      }
    }
  });
  it('draws slice paths', () => {
    expect(slicePath(0, 4)).toBe('M 0 0 L 0 -500 A 500 500 0 0 1 500 0 Z');
    expect(slicePath(0, 1)).toBe('M 0 -500 A 500 500 0 1 1 0 500 A 500 500 0 1 1 0 -500 Z');
  });
});
