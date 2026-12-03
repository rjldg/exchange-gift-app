import { describe, it, expect } from 'vitest';

const css = import.meta.glob('/src/**/*.css', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const tsx = import.meta.glob(['/src/**/*.tsx', '!/src/**/*.test.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ALLOWED = [
  '/src/looks/looks.css',
  '/src/looks/backdrops.css',
  '/src/wheel/Wheel.tsx', // Task 3 removes this
];
const NEUTRAL = new Set(['0,0,0', '255,255,255']);

describe('no hard-coded look colours', () => {
  it('stylesheets and components use look variables', () => {
    for (const [path, text] of Object.entries({ ...css, ...tsx })) {
      if (ALLOWED.includes(path)) continue;
      expect(text.match(/#[0-9a-f]{3,8}\b/gi) ?? [], path).toEqual([]);
      for (const m of text.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/g)) {
        expect(NEUTRAL.has(`${m[1]},${m[2]},${m[3]}`), `${path}: ${m[0]}`).toBe(true);
      }
    }
  });
});
