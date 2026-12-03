# Looks, Motion and Quality-of-Life Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three selectable looks (Cozy Classic, Winter Night Lights, Game Show Stage), backdrops that move and react to the game, smooth transitions, and seven quality-of-life features for hosts.

**Architecture:**
- **Settings:** each look is a TypeScript settings object (`src/looks/looks.ts`) plus a set of CSS variables selected by `data-look` on `<html>`. A React context hands the active look to the screens and the wheel.
- **Backdrops:** each look has its own backdrop component made of layers animated with CSS.
- **Reactions:** spins speed the backdrop up by changing the playback rate of the running animations; landings and steals add classes to the stage.
- **Quality of life:** the new features are small hooks and pure functions wired into the existing screens.

**Tech Stack:** Vite 8, React 19, TypeScript 7, Vitest 5 + jsdom + Testing Library (existing). New: `@fontsource/playfair-display`, `@fontsource/fredoka`. `canvas-confetti` is already installed.

**Spec:** `docs/superpowers/specs/2026-12-03-looks-motion-qol-design.md`. Reference demos with exact CSS values, to open in a browser:
- `docs/superpowers/specs/mockups/looks-and-motion.html`: Cozy and Winter backdrops; the wheel, buttons and fonts for all three looks.
- `docs/superpowers/specs/mockups/game-show-backdrops.html`: **option 2 only**, the Game Show backdrop.

## Global Constraints

- **Git:**
  - Work on a new branch, `feat/looks-motion-qol`, created from `main`. Commit after each task. Never commit to `main`.
  - **Never push, open PRs, merge or deploy.** Stop after Task 12 and report back. Finishing the branch and deploying happen in the planning session.
- **No new libraries** except the two `@fontsource` packages above: no animation libraries and no canvas engines.
- **Nothing loads from the network after the page loads.** Every font comes from an `@fontsource` import.
- **TypeScript `erasableSyntaxOnly`:** no `enum`, no `namespace`, no constructor parameter properties.
- **No `alert` / `confirm` / `prompt`.** Use the in-app dialogs.
- **Storage keys:** keep `gift-exchange:game`, `gift-exchange:setup`, `gift-exchange:muted` and the saved-game format exactly as they are. Add only `gift-exchange:look`.
- **Game rules:** don't change them. The only engine change is the optional `shuffle` argument on `createGame` (Task 11).
- **Looks:**
  - The default look is `gameshow`, and in it everything except the backdrop must look exactly as it does today.
  - These stay the same in every look: the steal-off wheel (silver ring, red and white lights), the red STEAL! button, the alarm reds, and the sounds.
- **Readability:** wheel labels stay at least 18 px tall on a 1920×1080 screen with 25 players, and the TV layout never scrolls.
- **Reduce motion:** under `prefers-reduced-motion: reduce`, the backdrop loops are paused, and there's no mouse-follow, no shake, no sparkles and no slice pop-out; confetti is small. Spins and results still play.
- **Tests:** every existing test keeps passing. Change an existing test only where a task says so.

## Review Focus

1. **Switching look in the middle of a spin:** the spin carries on and lands on the right result, and the game state doesn't change. Test in Task 7.
2. **Games saved before this update** (no look key in storage): they resume normally in Game Show Stage. Test in Task 1.
3. **Space or Enter while a button has focus** (for example Undo after a mouse click): only the shortcut runs; the focused button isn't also pressed. Test in Task 9.
4. **Storage blocked** (private window): switching looks still works for that visit, with no crash. Test in Task 7.
5. **SPIN pressed while a won slice is still popping out:** the spin uses the new list and lands on the right name. Test in Task 6.

---

## File Structure

```
src/looks/looks.ts            Look settings (ids, wheel styling, confetti/sparkle colours, name case)
src/looks/LookContext.tsx     LookProvider + useLook()
src/looks/looks.css           Per-look CSS variables (:root[data-look=…]) + look-neutral alarm colours
src/looks/Backdrop.tsx        The moving backdrop for the active look
src/looks/backdrops.css       Backdrop layers, land flash, alarm reactions, reduced/lite rules
src/looks/LookPicker.tsx      Swatch picker (start-screen row) + LookDialog (in-game)
src/motion/motion.ts          spinRateSchedule, setMotionRate, pulseClass
src/motion/useStageMotion.ts  Spin, land and alarm reactions on a stage element
src/motion/frameMonitor.ts    Frame-rate sampler for lite mode
src/motion/MotionMode.tsx     MotionModeProvider + useMotionMode() ('full' | 'lite' | 'reduced')
src/motion/useParallax.ts     Mouse-follow depth (--px / --py on the stage)
src/motion/useSparkles.ts     Click/tap sparkles on empty backdrop
src/motion/transitions.css    Banner, pop-in, screen fade, view-transition timing
src/ui/fullscreen.ts          Fullscreen support/toggle + useFullscreen + FullscreenButton
src/ui/wakeLock.ts            useWakeLock
src/screens/game/shortcuts.ts commandForKey, isTypingTarget
src/screens/game/ClaimsDialog.tsx  "WHO HAS WHAT" pop-up
src/screens/end/results.ts    formatResults
Modified: App.tsx, main.tsx, theme.css, every screen's .tsx/.css, Wheel.tsx/.css, confetti.ts,
          names.ts, engine.ts, persistence.ts, test/fakes.ts, and their tests.
```

---

### Task 1: Look settings, saved look and app wiring

**Files:**
- Create: `src/looks/looks.ts`, `src/looks/LookContext.tsx`, `src/looks/looks.test.ts`
- Modify: `package.json`, `src/main.tsx`, `src/game/persistence.ts`, `src/game/persistence.test.ts`, `src/App.tsx`, `src/App.test.tsx`
- Commit alongside: `docs/superpowers/` (spec, plan, mockups), if not yet committed

**Interfaces:**
- Produces (`looks.ts`):

```ts
import type { SliceColor } from '../wheel/geometry';
export type LookId = 'cozy' | 'winter' | 'gameshow';
export const LOOK_IDS: readonly LookId[] = ['gameshow', 'cozy', 'winter']; // picker order
export const DEFAULT_LOOK: LookId = 'gameshow';
export type LightStyle = 'sparkle' | 'string' | 'marquee';
export interface WheelLook {
  viewBox: string;
  ring: { stops: readonly [string, string, string]; innerEdge: string; outerLine: string };
  lights: { style: LightStyle; count: number; radius: number; size: number; colors: readonly string[] };
  hub: { stops: readonly [string, string]; stroke: string; icon: string; iconAccent: string };
  pointer: { fill: string; stroke: string; glow: boolean };
  slices: readonly SliceColor[];
  highlight: SliceColor;
  empty: string;
}
export interface Look {
  id: LookId; name: string; swatch: readonly [string, string, string];
  wheel: WheelLook; confetti: readonly string[]; sparkles: readonly string[];
  stampText: string; uppercaseNames: boolean; namesIcon: 'star' | 'snowflake';
}
export const LOOKS: Readonly<Record<LookId, Look>>;
export const STEAL_OFF_WHEEL: WheelLook;
export function isLookId(value: unknown): value is LookId;
export function displayName(look: Look, name: string): string; // uppercaseNames ? toLocaleUpperCase : as typed
```

- Produces (`LookContext.tsx`):
  - `LookProvider({ look, children }: { look: LookId; children: ReactNode })`
  - `useLook(): Look`. Without a provider it returns `LOOKS.gameshow`, so existing tests render unchanged.
- Produces (`persistence.ts`):
  - `LOOK_KEY = 'gift-exchange:look'`
  - `loadLook(storage: Storage | null): LookId`: returns `DEFAULT_LOOK` when the value is missing or invalid, or storage throws.
  - `saveLook(storage: Storage | null, look: LookId): void`: same error handling as `saveMuted`.
- Produces (`App.tsx`):
  - look state from `loadLook`;
  - `document.documentElement.dataset.look` is kept equal to the active look;
  - screens are wrapped in `<LookProvider>`;
  - `handleLookChange(id: LookId)` sets the look and calls `saveLook`. It's wired to the UI in Task 7.
- **Values (from the spec and the mockups):**

```ts
// gameshow: today's look, unchanged
wheel: { viewBox: '-560 -600 1120 1160',
  ring: { stops: ['#ffe38a', '#d59a1a', '#a86b08'], innerEdge: '#7a4a00', outerLine: 'rgba(255,255,255,0.35)' },
  lights: { style: 'marquee', count: 28, radius: 524, size: 11, colors: ['#ffb300'] },
  hub: { stops: ['#ff5a6a', '#b0122a'], stroke: '#f4c430', icon: '#ffd84d', iconAccent: '#b0122a' },
  pointer: { fill: '#ffd84d', stroke: '#7a4a00', glow: false },
  slices: SLICE_COLORS, highlight: { fill: '#ffffff', text: '#c5102a' }, empty: '#3a0a12' },
confetti: ['#ffd84d', '#e63946', '#1d9a6c', '#ffffff'], sparkles: ['#ffd84d', '#ffffff'],
stampText: 'STOLEN!', uppercaseNames: true, namesIcon: 'star', name: 'Game Show Stage', swatch: ['#a3182b', '#ffd84d', '#5e0b17']
// cozy
wheel: { viewBox: '-560 -600 1120 1160',
  ring: { stops: ['#e9c766', '#d4a73a', '#8a6a1c'], innerEdge: '#8a6a1c', outerLine: 'rgba(255,240,200,0.35)' },
  lights: { style: 'sparkle', count: 14, radius: 524, size: 22, colors: ['#ffd36b'] },
  hub: { stops: ['#fff8e8', '#e9d8b0'], stroke: '#d4a73a', icon: '#c9962c', iconAccent: '#b3202a' },
  pointer: { fill: '#e8c15a', stroke: '#8a6a1c', glow: false },
  slices: [{ fill: '#b3202a', text: '#fff6e6' }, { fill: '#f3e9d2', text: '#7a1219' }, { fill: '#1f6b47', text: '#fff6e6' }, { fill: '#d4a73a', text: '#3a2805' }],
  highlight: { fill: '#fff6e6', text: '#b3202a' }, empty: '#0f3828' },
confetti: ['#d4a73a', '#b3202a', '#1f6b47', '#fff6e6'], sparkles: ['#fff3c4', '#e8c15a'],
stampText: 'Stolen!', uppercaseNames: false, namesIcon: 'star', name: 'Cozy Classic', swatch: ['#1f6046', '#e8c15a', '#b3202a']
// winter
wheel: { viewBox: '-610 -650 1220 1260',
  ring: { stops: ['#ffffff', '#eef4ff', '#9db7ff'], innerEdge: '#9db7ff', outerLine: 'rgba(157,183,255,0.6)' },
  lights: { style: 'string', count: 22, radius: 576, size: 15, colors: ['#ff4d6d', '#ffbe0b', '#2ec4b6', '#4361ee', '#9b5de5'] },
  hub: { stops: ['#ffffff', '#dfe8ff'], stroke: '#9db7ff', icon: '#4361ee', iconAccent: '#ff4d6d' },
  pointer: { fill: '#ffffff', stroke: '#9db7ff', glow: true },
  slices: [{ fill: '#ff4d6d', text: '#ffffff' }, { fill: '#2ec4b6', text: '#04211e' }, { fill: '#4361ee', text: '#ffffff' }, { fill: '#ffbe0b', text: '#2b1d00' }, { fill: '#9b5de5', text: '#ffffff' }],
  highlight: { fill: '#ffffff', text: '#4361ee' }, empty: '#0d1846' },
confetti: ['#ff4d6d', '#2ec4b6', '#4361ee', '#ffbe0b', '#9b5de5', '#ffffff'], sparkles: ['#ffffff', '#bcd4ff'],
stampText: 'STOLEN!', uppercaseNames: false, namesIcon: 'snowflake', name: 'Winter Night Lights', swatch: ['#0d1846', '#ffd166', '#2ec4b6']
// STEAL_OFF_WHEEL (every look)
{ viewBox: '-560 -600 1120 1160',
  ring: { stops: ['#ffffff', '#c4c6d2', '#7d7f8c'], innerEdge: '#4a4c56', outerLine: 'rgba(255,255,255,0.35)' },
  lights: { style: 'marquee', count: 28, radius: 524, size: 11, colors: ['#e0102a', '#cfd3e6'] },
  hub: { stops: ['#ff5a6a', '#b0122a'], stroke: '#f4c430', icon: '#ffd84d', iconAccent: '#b0122a' },
  pointer: { fill: '#ffd84d', stroke: '#7a4a00', glow: false },
  slices: STEAL_OFF_COLORS, highlight: { fill: '#ffffff', text: '#c5102a' }, empty: '#3a0a12' }
```

- [ ] **Step 1: Branch and install.**
  - `git checkout -b feat/looks-motion-qol`
  - `npm install @fontsource/playfair-display @fontsource/fredoka`
  - In `src/main.tsx`, import `@fontsource/playfair-display/800-italic.css`, `@fontsource/playfair-display/900-italic.css` and `@fontsource/fredoka/500.css`, `600.css`, `700.css`.
- [ ] **Step 2: Write the failing tests.**

```ts
// looks.test.ts
import { describe, it, expect } from 'vitest';
import { LOOKS, LOOK_IDS, DEFAULT_LOOK, STEAL_OFF_WHEEL, isLookId, displayName } from './looks';
import { STEAL_OFF_COLORS } from '../wheel/geometry';
describe('looks', () => {
  it('has exactly the three looks, game show first and default', () => {
    expect(LOOK_IDS).toEqual(['gameshow', 'cozy', 'winter']);
    expect(DEFAULT_LOOK).toBe('gameshow');
    expect(LOOK_IDS.map((id) => LOOKS[id].name)).toEqual(['Game Show Stage', 'Cozy Classic', 'Winter Night Lights']);
  });
  it('gives every look a complete wheel and colours', () => {
    for (const id of LOOK_IDS) {
      const l = LOOKS[id];
      expect(l.id).toBe(id);
      expect(l.wheel.slices.length).toBeGreaterThanOrEqual(3);
      expect(l.wheel.lights.count).toBeGreaterThan(0);
      expect(l.confetti.length).toBeGreaterThanOrEqual(3);
      expect(l.sparkles.length).toBeGreaterThanOrEqual(2);
    }
  });
  it('keeps the steal-off wheel silver with red and white lights', () => {
    expect(STEAL_OFF_WHEEL.ring.stops[0]).toBe('#ffffff');
    expect(STEAL_OFF_WHEEL.lights.colors).toEqual(['#e0102a', '#cfd3e6']);
    expect(STEAL_OFF_WHEEL.slices).toBe(STEAL_OFF_COLORS);
  });
  it('recognises look ids', () => {
    expect(isLookId('cozy')).toBe(true);
    expect(isLookId('Cozy')).toBe(false);
    expect(isLookId(null)).toBe(false);
  });
  it('shows names in the look\'s case', () => {
    expect(displayName(LOOKS.gameshow, 'Ana')).toBe('ANA');
    expect(displayName(LOOKS.cozy, 'Ana')).toBe('Ana');
  });
});
```

  Add to `persistence.test.ts`:
  - `round-trips the look`: `saveLook(s, 'winter')` then `loadLook(s)` gives `'winter'`.
  - `bad or missing look falls back to gameshow`: `''`, `'neon'`, a missing key, `null` storage and `failingStorage()` all give `'gameshow'`.

  Add to `App.test.tsx`:
  - `applies the default look`: after render, `document.documentElement.dataset.look` is `'gameshow'`.
  - `restores a saved look`: `s.setItem('gift-exchange:look', 'cozy')`, render, and the look is `'cozy'`.
  - `old saves resume in the default look` (Review Focus 2): put a saved stealWindow game in `GAME_KEY` with no look key, render, click `Resume the game in progress`; `GIFT CLAIMED` shows and the look is `'gameshow'`.
- [ ] **Step 3: Run and confirm they fail.** `npx vitest run src/looks src/game/persistence.test.ts src/App.test.tsx`. Expected: FAIL (modules or exports missing).
- [ ] **Step 4: Implement** `looks.ts`, `LookContext.tsx`, the persistence functions and the App wiring.
- [ ] **Step 5: Run and confirm they pass.** Same command, then `npm test`: all green.
- [ ] **Step 6: Commit** with message `feat(looks): look settings, saved look and provider`.

---

### Task 2: Look colours and fonts in every stylesheet

**Files:**
- Create: `src/looks/looks.css`, imported in `main.tsx` straight after `theme.css`; `src/looks/colorGuard.test.ts`
- Modify: `src/styles/theme.css`, `src/screens/game/GameScreen.css`, `src/screens/steal/steal.css`, `src/screens/start/StartScreen.css`, `src/screens/end/EndScreen.css`, `src/wheel/Wheel.css`, plus `GameScreen.tsx` and `StartScreen.tsx` (they contain hex literals)

**Interfaces:**
- Produces these CSS variables. They're defined per look under `:root[data-look="gameshow"]`, `:root[data-look="cozy"]` and `:root[data-look="winter"]`, and the `gameshow` values are also used when no attribute is set:

| Variable | gameshow | cozy | winter |
|---|---|---|---|
| `--bg-top / --bg-mid / --bg-bot` | `#a3182b / #5e0b17 / #1c0307` | `#1f6046 / #0f3828 / #061a10` | `#050919 / #0d1846 / #1f2d6e` |
| `--stage-bg` | `radial-gradient(130% 100% at 50% 0%, top 0%, mid 45%, bot 100%)` | `radial-gradient(120% 95% at 28% 45%, top 0%, mid 52%, bot 100%)` | `linear-gradient(180deg, top 0%, mid 55%, bot 100%)` |
| `--page-bg` | `#1c0307` | `#061a10` | `#050919` |
| `--accent` / `--accent-rgb` | `#ffd84d` / `255 216 77` | `#e8c15a` / `232 193 90` | `#ffd166` / `255 209 102` |
| `--accent-dim` | `#f4c430` | `#d4a73a` | `#9db7ff` |
| `--text` / `--text-soft` | `#fff4dc` / `#ffe9b0` | `#f6ecd9` / `#f3e3b8` | `#eef3ff` / `#dfe8ff` |
| `--headline` | `#ffd84d` | `#f3d27a` | `#ffffff` |
| `--headline-shadow` | today's 3-layer red shadow | `0 .07em .12em rgba(0,0,0,.45)` | `0 0 .38em rgba(140,180,255,.9), 0 0 .1em rgba(255,255,255,.8)` |
| `--btn-bg` | `linear-gradient(180deg, #ff3b4f, #c5102a)` | `linear-gradient(180deg, #f7dc8a, #c9962c)` | `linear-gradient(135deg, #ff4d6d, #ff9f1c)` |
| `--btn-text` / `--btn-border` / `--btn-edge` | `#ffffff` / `#ffd84d` / `#7a0816` | `#12382a` / `#8a6a1c` / `#8a6a1c` | `#ffffff` / `transparent` / `#b3304a` |
| `--btn-glow` | `0 0 0 transparent` | `0 0 0 transparent` | `0 0 1.1em rgba(255,110,90,.65)` |
| `--panel-bg` / `--panel-border` | `linear-gradient(#3a0610, #1c0307)` / `#ffd84d` | `linear-gradient(#0f3828, #061a10)` / `#d4a73a` | `linear-gradient(#0d1846, #050919)` / `#9db7ff` |
| `--glass` | `rgba(0,0,0,.3)` | `rgba(6,26,16,.55)` | `rgba(5,9,25,.5)` |
| `--font-display` / weight / style | `'Bungee', sans-serif` / `400` / `normal` | `'Playfair Display', Georgia, serif` / `900` / `italic` | `'Fredoka', sans-serif` / `700` / `normal` |
| `--font-body` / `--font-label-weight` | `'Montserrat', sans-serif` / `800` | `'Montserrat', sans-serif` / `800` | `'Fredoka', sans-serif` / `600` |

- These are look-neutral and defined once in `:root`: `--alarm: #ff2d3f`, `--alarm-deep: #c5102a`, `--alarm-edge: #7a0816` and `--alarm-rgb: 255 45 63`. The STEAL! button, the STOLEN! overlay and the steal-off use them in every look.
- The old variable names (`--gold`, `--gold-dim`, `--cream`, `--pale`, `--red*`, `--velvet-*`) are removed, and every use is renamed.
- Translucent accent tints become `rgb(var(--accent-rgb) / A)`.
- `.stage`, the fatal screen and `html`/`body` use `--stage-bg` and `--page-bg`.
- Headings, buttons and big names use `font-family: var(--font-display); font-weight: var(--font-display-weight); font-style: var(--font-display-style)`.

- [ ] **Step 1: Write the failing guard test** `src/looks/colorGuard.test.ts`. Literal colours may appear only in files that define looks.

```ts
import { describe, it, expect } from 'vitest';
const css = import.meta.glob('/src/**/*.css', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const tsx = import.meta.glob(['/src/**/*.tsx', '!/src/**/*.test.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ALLOWED = ['/src/looks/looks.css', '/src/looks/backdrops.css'];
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
```

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/looks/colorGuard.test.ts`. Expected: FAIL, listing today's literals (including `Wheel.tsx`, which Task 3 fixes; until then add `'/src/wheel/Wheel.tsx'` to `ALLOWED` with a `// Task 3 removes this` comment).
- [ ] **Step 3: Implement.**
  - Write `looks.css` with the table above.
  - Rewrite every look-specific value in the listed stylesheets to use the variables, and rename the old variables.
  - Move the two hex literals out of `GameScreen.tsx` and `StartScreen.tsx` into CSS.
  - Steal and alarm reds use the `--alarm*` variables.
- [ ] **Step 4: Run and confirm it passes.** `npm test`: all green.
- [ ] **Step 5: Visual check.** `npm run dev`, with `document.documentElement.dataset.look` set to each value in devtools.
  - `gameshow` looks the same as https://exchangegift.up.railway.app.
  - `cozy` and `winter` show their colours and fonts on the start, game and end screens and in the pop-ups. The backdrop stays plain until Task 4.
- [ ] **Step 6: Commit** with message `refactor(looks): drive colours and fonts from look variables`.

---

### Task 3: The wheel in each look

**Files:** Modify `src/wheel/Wheel.tsx`, `src/wheel/Wheel.css`, `src/wheel/Wheel.test.tsx`, `src/looks/colorGuard.test.ts` (remove the Task 2 allowance)

**Interfaces:**
- Consumes: `useLook()`, `STEAL_OFF_WHEEL`, `LOOKS`, `WheelLook` (Task 1).
- Produces: `Wheel` keeps its props. Rendering rules:
  - **Settings:** `variant === 'stealOff'` uses `STEAL_OFF_WHEEL`; otherwise `useLook().wheel`.
  - **viewBox** comes from the settings.
  - **Ring:** a gradient band from `ring.stops`, an inner edge line in `innerEdge`, and an outer line in `outerLine`.
  - **Lights:** `count` circles `<circle class="wheel-light wheel-light--{style}">`, evenly spaced at `radius` with radius `size`.
    - Fill is a radial gradient from white to `colors[i % colors.length]`.
    - For `string`, the circle at 12 o'clock is skipped so it doesn't overlap the pointer.
    - `sparkle` lights twinkle (scale and opacity, random delays), `string` lights twinkle (opacity, random delays), and `marquee` lights blink alternately (as today).
    - A dimmed wheel's lights are paused, as today.
  - **Hub:** gradient from `hub.stops`, with `hub.stroke`.
    - The names wheel shows a star, or a snowflake when `look.namesIcon === 'snowflake'`.
    - The gift wheel shows a gift box drawn in `hub.icon` and `hub.iconAccent`.
    - The steal-off wheel shows "!".
    - The icon group has `data-hub-icon="star" | "snowflake" | "gift" | "bang"`.
  - **Pointer:** `pointer.fill` / `pointer.stroke`. When `glow` is true, add a soft white drop-shadow.
  - **Slices:** colours from `slices`, the won slice from `highlight`, and an empty wheel from `empty`.
  - Labels use `var(--font-body)` and `var(--font-label-weight)`.
- No hex literals remain in `Wheel.tsx`.

- [ ] **Step 1: Write the failing tests** in `Wheel.test.tsx`, wrapping renders in `<LookProvider look="…">`:

| Test | Assertion |
|---|---|
| `draws each look's lights` | cozy: 14 `.wheel-light--sparkle`; winter: 21 `.wheel-light--string` (22 minus the one under the pointer); gameshow: 28 `.wheel-light--marquee` |
| `uses the look's slice colours` | cozy names wheel with 5 labels: the first two slice paths have fill `#b3202a` and `#f3e9d2` |
| `steal-off wheel is the same in every look` | for each look, `variant="stealOff"`: 28 `.wheel-light--marquee`, the first slice fill is `STEAL_OFF_COLORS[0].fill`, and `[data-hub-icon="bang"]` exists |
| `hub icons follow the look` | winter names: `[data-hub-icon="snowflake"]`; gameshow names: `star`; any gifts wheel: `gift` |
| `viewBox follows the look` | winter: `-610 -650 1220 1260`; cozy: `-560 -600 1120 1160` |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/wheel/Wheel.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the rules above, and remove the Task 2 allowance from the guard test.
- [ ] **Step 4: Run and confirm it passes.** `npm test`: all green, including the existing Wheel tests without a provider.
- [ ] **Step 5: Commit** with message `feat(wheel): ring, lights, hub and colours per look`.

---

### Task 4: Moving backdrops

**Files:**
- Create: `src/looks/Backdrop.tsx`, `src/looks/backdrops.css`, `src/looks/Backdrop.test.tsx`
- Modify: `StartScreen.tsx`, `GameScreen.tsx`, `EndScreen.tsx` (swap the `stage-beam`/`stage-floor` divs for `<Backdrop />`), `theme.css` (remove `.stage-beam*` and `.stage-floor`)

**Interfaces:**
- Produces: `Backdrop(): JSX.Element`, which reads `useLook()`. The structure:

```html
<div class="backdrop" data-backdrop="{look.id}" aria-hidden="true">
  <div class="bd-layer bd-far">…</div><div class="bd-layer bd-mid">…</div><div class="bd-layer bd-near">…</div>
  <div class="bd-flash"></div><div class="bd-alarm"></div>
</div>
```

- Contents, with class names fixed for the tests and CSS. Ports come from the mockups.

| Look | far | mid | near |
|---|---|---|---|
| cozy | 11 × `.bd-bokeh` (random size, position and drift, chosen once on mount) | `.bd-snow.bd-snow--far` | `.bd-snow.bd-snow--near` |
| winter | `.bd-stars`, `.bd-aurora.bd-aurora--1`, `.bd-aurora.bd-aurora--2` | `.bd-hill`, `.bd-snow.bd-snow--far` | `.bd-snow.bd-snow--near`, `.bd-string` holding 24 × `.bd-string-bulb` in 2 swags |
| gameshow | `.bd-led-base`, `.bd-led-wave` | `.bd-rays`, `.bd-beam.bd-beam--left`, `.bd-beam.bd-beam--right` | `.bd-floor`, `.bd-siren.bd-siren--left`, `.bd-siren.bd-siren--right` (visible only during an alarm) |

- Layout:
  - `.backdrop` sits behind the canvas, filling `.stage` plus 4% on every side (room for mouse-follow in Task 6). It's sized in the stage's container units so it scales with the screen.
  - `.stage` gets `background: var(--stage-bg)`.
  - `.bd-flash` and `.bd-alarm` stay transparent until Task 5.
  - Backdrop elements must never create page scroll.

- [ ] **Step 1: Write the failing tests** in `Backdrop.test.tsx`:

| Test | Assertion |
|---|---|
| `cozy has fairy lights and two snow layers` | 11 `.bd-bokeh`, plus 1 `.bd-snow--far` and 1 `.bd-snow--near` |
| `winter has stars, aurora, hill and string lights` | `.bd-stars`, 2 `.bd-aurora`, `.bd-hill`, 24 `.bd-string-bulb` |
| `gameshow has the LED wall and rays` | `.bd-led-base`, `.bd-led-wave`, `.bd-rays`, 2 `.bd-beam`, 2 `.bd-siren` |
| `is hidden from screen readers and tagged with the look` | `aria-hidden="true"`, and `data-backdrop` equals the provider's look |
| `every screen has one backdrop` | StartScreen, GameScreen (built with `createGame`) and EndScreen (a finished 2-player state) each render exactly 1 `.backdrop` |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/looks/Backdrop.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** `Backdrop.tsx` and `backdrops.css` (the idle loops only), and swap them into the three screens.
- [ ] **Step 4: Run and confirm it passes.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat(looks): moving backdrops for all three looks`.

---

### Task 5: Reactions to spins, landings and steals

**Files:**
- Create: `src/motion/motion.ts`, `src/motion/motion.test.ts`, `src/motion/useStageMotion.ts`, `src/motion/useStageMotion.test.tsx`
- Modify: `src/effects/confetti.ts`, `GameScreen.tsx` (+test), `StealOff.tsx`, `StolenOverlay.tsx`, `steal.css`, `steal.test.tsx`, `EndScreen.tsx`, `backdrops.css`

**Interfaces:**
- Produces (`motion.ts`):

```ts
export interface RateStep { atMs: number; rate: number }
export function spinRateSchedule(durationMs: number): RateStep[];
// [{atMs:0,rate:4},{atMs:Math.round(durationMs*0.6),rate:2.2},{atMs:durationMs,rate:1}]; durationMs <= 0 → [{atMs:0,rate:1}]
export const MOTION_TARGETS = '.backdrop .bd-layer *, svg[data-lit="true"] .wheel-light';
export function setMotionRate(root: ParentNode, rate: number): void; // every Animation from el.getAnimations() on MOTION_TARGETS → updatePlaybackRate(rate)
export function pulseClass(el: Element, cls: string, ms: number): void; // remove, force reflow, add, remove after ms
```

- Produces (`useStageMotion.ts`): `useStageMotion(): { stageRef: RefObject<HTMLDivElement | null>; spinStarted(durationMs: number): void; landed(): void; alarm(): void }`.
  - `spinStarted` applies `spinRateSchedule` with timers.
  - `landed` calls `pulseClass(stage, 'stage--land', 1100)`.
  - `alarm` calls `pulseClass(stage, 'stage--alarm', 2300)`.
  - Timers are cleared on unmount.
  - Under `data-motion="reduced"` on `<html>`, `spinStarted` does nothing.
- Produces (`confetti.ts`): `burst(kind: 'gift' | 'finale' | 'sparkle', colors: readonly string[], origin?: { x: number; y: number }): void`. `'sparkle'` is about 16 small particles from `origin` with low speed and a short life.
- Produces:
  - `StealOff` props: add `onSpinStart?: (durationMs: number) => void`.
  - `StolenOverlay` props: add `onShown?: () => void`, called once on mount.
- Wiring:
  - **GameScreen:** `ref={motion.stageRef}` on `.stage`.
    - `startSpin` calls `motion.spinStarted(spinDurationMs)`.
    - Both landing handlers call `motion.landed()` and `burst('gift', look.confetti, origin)`, where `origin` is the top-centre of the landed wheel's slot, normalised to the viewport.
    - Passes `onSpinStart={motion.spinStarted}` to StealOff and `onShown={motion.alarm}` to StolenOverlay.
    - Names in the banner use `displayName(look, …)`.
  - **StolenOverlay:**
    - The stamp text is `look.stampText`.
    - The `.stolen-siren` elements render only when `look.id === 'gameshow'`.
    - Names use `displayName`, except inside buttons, which keep today's text.
  - **EndScreen:** `burst('finale', look.confetti)`.
  - **CSS (`backdrops.css`):**
    - Landing: `.stage--land .bd-flash` blooms in the look's colour (~1 s); winter's `.bd-string-bulb` also blinks 5 times.
    - Alarm: `.stage--alarm .bd-alarm` pulses red 4 times, and `.stage--alarm .canvas, .stage--alarm .game-phone` shake twice.
    - Per-look alarm: cozy `.bd-bokeh` turn red; winter `.bd-string-bulb` turn red and blink; gameshow `.bd-led-wave` and `.bd-rays` turn red and `.bd-siren` becomes visible and spins.

- [ ] **Step 1: Write the failing tests.**

```ts
// motion.test.ts
import { describe, it, expect, vi } from 'vitest';
import { spinRateSchedule, setMotionRate, pulseClass } from './motion';
describe('motion', () => {
  it('speeds up then eases back over a spin', () => {
    expect(spinRateSchedule(5500)).toEqual([{ atMs: 0, rate: 4 }, { atMs: 3300, rate: 2.2 }, { atMs: 5500, rate: 1 }]);
    expect(spinRateSchedule(0)).toEqual([{ atMs: 0, rate: 1 }]);
  });
  it('changes the playback rate of backdrop and lit-wheel animations only', () => {
    document.body.innerHTML = '<div class="backdrop"><div class="bd-layer"><i id="a"></i></div></div><svg data-lit="false"><circle class="wheel-light" id="b"/></svg>';
    const a = { updatePlaybackRate: vi.fn() }, b = { updatePlaybackRate: vi.fn() };
    (document.getElementById('a') as any).getAnimations = () => [a];
    (document.getElementById('b') as any).getAnimations = () => [b];
    setMotionRate(document, 4);
    expect(a.updatePlaybackRate).toHaveBeenCalledWith(4);
    expect(b.updatePlaybackRate).not.toHaveBeenCalled();
  });
  it('pulses a class for a set time', () => {
    vi.useFakeTimers(); const el = document.createElement('div');
    pulseClass(el, 'stage--land', 1100); expect(el.classList.contains('stage--land')).toBe(true);
    vi.advanceTimersByTime(1100); expect(el.classList.contains('stage--land')).toBe(false); vi.useRealTimers();
  });
});
```

  `useStageMotion.test.tsx` mocks `./motion`'s `setMotionRate` and uses fake timers:
  - `spinStarted(1000)` calls `setMotionRate` with `4` at 0 ms, `2.2` at 600 ms and `1` at 1000 ms;
  - with `document.documentElement.dataset.motion = 'reduced'` it makes no calls.

  Add to `GameScreen.test.tsx` (mock `../../effects/confetti`):
  - `gift landing bursts confetti in the look's colours`: `burst` is called with `('gift', LOOKS.gameshow.confetti, expect.any(Object))`.
  - `names landing bursts too`.
  - `a steal sets off the alarm`: rendering the after-steal state gives `.stage` the class `stage--alarm`.

  Add to `steal.test.tsx`:
  - `overlay follows the look`: gameshow shows `STOLEN!` and 2 `.stolen-siren`; cozy shows `Stolen!` and 0 `.stolen-siren`.
  - `onShown` is called once.
- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/motion src/screens`. Expected: FAIL.
- [ ] **Step 3: Implement** everything above. Update the existing `burst` call sites and test mocks to the new signature.
- [ ] **Step 4: Run and confirm they pass.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat(motion): backdrop reacts to spins, landings and steals`.

---

### Task 6: Transitions, mouse-follow, sparkles and motion modes

**Files:**
- Create: `src/motion/frameMonitor.ts` (+test), `src/motion/MotionMode.tsx` (+test), `src/motion/useParallax.ts`, `src/motion/useSparkles.ts` (+tests), `src/motion/transitions.css`
- Modify: `App.tsx`, `GameScreen.tsx`, `StartScreen.tsx`, `EndScreen.tsx`, `Wheel.tsx` (+test), `backdrops.css`, `theme.css`, `useStageMotion.ts`

**Interfaces:**
- Produces (`frameMonitor.ts`):

```ts
export function createFrameMonitor(o: { raf: (cb: FrameRequestCallback) => number; caf: (id: number) => void;
  now: () => number; sampleFrames?: number /* 90 */; minFps?: number /* 45 */; onSlow: () => void }): { start(): void; stop(): void };
// Ignores the first 500 ms after start, then averages over sampleFrames frames; calls onSlow once if the average fps < minFps; then stops.
```

- Produces (`MotionMode.tsx`):
  - `type MotionMode = 'full' | 'lite' | 'reduced'`
  - `MotionModeProvider({ children })`
  - `useMotionMode(): { mode: MotionMode; checkNow(): void }`
  - The mode is `'reduced'` while `matchMedia('(prefers-reduced-motion: reduce)')` matches (it updates live). Otherwise it's `'lite'` once a frame monitor reports slow, and `'full'` before that.
  - A monitor runs on mount. `checkNow()` (called from `useStageMotion.spinStarted`) runs another pass unless the mode is already lite.
  - App wraps everything in the provider and keeps `document.documentElement.dataset.motion` equal to the mode.
- Produces:
  - `useParallax(stageRef, enabled: boolean): void`: on `pointermove` with `pointerType === 'mouse'`, sets `--px` and `--py` on the stage (each from −1 to 1, 3 decimals) via `requestAnimationFrame`. `pointerleave` resets both to `0`. It's enabled only when the mode is `'full'`.
  - `useSparkles(stageRef, colors, enabled: boolean): void`: a click calls `burst('sparkle', colors, { x: clientX / innerWidth, y: clientY / innerHeight })` only when both of these are true:
    - the target isn't inside `button, a, input, textarea, select, svg, h1, h2, h3, p, li, label, [role="dialog"], [data-no-sparkle]`;
    - the target has no text node of its own with visible text (empty layout boxes only).

    It's enabled when the mode isn't `'reduced'`.
  - **Confetti amount:** `burst` reads `document.documentElement.dataset.motion`. `'lite'` halves every particle count; `'reduced'` uses a quarter and skips `'sparkle'` entirely.
  - GameScreen, StartScreen and EndScreen each call both hooks on their `.stage`.
- **CSS (`transitions.css`, `backdrops.css`):**
  - **Mouse-follow:** `.bd-far`, `.bd-mid` and `.bd-near` translate by `--px`/`--py` × 0.8 / 1.6 / 2.8 units, easing over 0.6 s.
  - **Banner:** the game banner gets `key={phaseKey}` so it remounts on each step. Its children animate in (slide up and fade, 0.5 s) staggered 0 / 0.06 / 0.12 s.
  - **Wheels:** `.wheel-svg` filter transition 0.6 s.
  - **Pop-ups:** `.dialog-card`, `.steal-picker-modal`, `.corner-menu` and `.claims-dialog` pop in (scale 0.94 to 1 and fade, 0.2 s).
  - **Screens:** App wraps the active screen in `<div className="screen-fade" key={'start' | 'game' | 'end'}>`, which fades in over 0.4 s.
  - **`[data-motion="reduced"]`:** backdrop and wheel-light animations paused, and no shake.
  - **`[data-motion="lite"]`:** no `filter: blur` on `.bd-bokeh` or `.bd-aurora`, `.bd-snow--far` and `.bd-stars` hidden, and fewer string bulbs. Confetti is handled in `burst` (above).
- **Wheel pop-out:**
  - When `labels` changes by losing exactly one entry, keep rendering the old labels for 400 ms. The removed slice gets `data-leaving="true"` and the class `wheel-slice--leaving` (it shrinks and fades). Then render the new labels.
  - A new `spin.id` during those 400 ms switches to the new labels immediately, before the spin starts.
  - With `data-motion="reduced"`, there's no pop-out.

- [ ] **Step 1: Write the failing tests.**

```ts
// frameMonitor.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createFrameMonitor } from './frameMonitor';
function run(frameMs: number) {
  let t = 0; const q: FrameRequestCallback[] = []; const onSlow = vi.fn();
  const m = createFrameMonitor({ raf: (cb) => q.push(cb), caf: () => {}, now: () => t, onSlow });
  m.start(); for (let i = 0; i < 400; i++) { t += frameMs; q.splice(0).forEach((cb) => cb(t)); }
  return onSlow;
}
describe('frame monitor', () => {
  it('stays quiet at 60 fps', () => expect(run(16.7)).not.toHaveBeenCalled());
  it('reports once at 30 fps', () => expect(run(33.3)).toHaveBeenCalledTimes(1));
});
```

  Other tests:

  | Test | Assertion |
  |---|---|
  | `MotionMode: reduce setting wins` | stub `matchMedia` with `matches:true` for the reduce query; `mode` is `'reduced'` and `<html data-motion="reduced">` |
  | `MotionMode: slow device goes lite` | mock `createFrameMonitor` to call `onSlow` on `start()`; `mode` is `'lite'` |
  | `parallax follows the mouse only` | a mouse `pointermove` at 75% width and 25% height gives `--px` `0.500` and `--py` `-0.500` after a rAF; a touch `pointermove` changes nothing; `enabled=false` changes nothing |
  | `sparkles only on empty backdrop` | a click on the stage calls `burst('sparkle', colors, {x, y})`; a click on a button, on a `<p>`, or on a `<div>` containing text does not; `enabled=false` does not |
  | `confetti follows the motion mode` | with `canvas-confetti` mocked: `<html data-motion="lite">` gives `burst('gift', …)` a `particleCount` of 60 (half of 120); `'reduced'` gives 30, and `burst('sparkle', …)` makes no call |
  | `won slice pops out, then leaves` (Wheel, fake timers) | rerender from `['A','B','C']` to `['A','C']`: 3 labels, with `B` carrying `data-leaving="true"`; after 400 ms, 2 labels |
  | `spinning during a pop-out uses the new list` (Review Focus 5) | in the same situation, rerender with `spin={{ id: 1, index: 1, durationMs: 0 }}`; labels are `['A','C']` straight away and `onLanded(1)` is called (label `C`) |

- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/motion src/wheel`. Expected: FAIL.
- [ ] **Step 3: Implement** everything above. If an existing test counts wheel labels right after a removal, update it to use fake timers and advance 400 ms, and note it in the commit body.
- [ ] **Step 4: Run and confirm they pass.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat(motion): transitions, mouse-follow, sparkles, reduced and lite modes`.

---

### Task 7: Look picker

**Files:**
- Create: `src/looks/LookPicker.tsx`, `src/looks/LookPicker.test.tsx`
- Modify: `StartScreen.tsx` (+test), `CornerControls.tsx`, `GameScreen.tsx` (+test), `App.tsx` (+test), `transitions.css`

**Interfaces:**
- Produces:
  - `LookPicker({ onChange }: { onChange(id: LookId): void })`: a row headed `LOOK`, with 3 buttons in `LOOK_IDS` order. Each shows its 3 `swatch` dots and its `name`, and has `aria-pressed` set for the current `useLook().id`.
  - `LookDialog({ onChange, onClose }: { onChange(id: LookId): void; onClose(): void })`: `role="dialog"`, `aria-label="Change look"`, contains the `LookPicker`, plus a `CLOSE` button, Esc and backdrop click to close. Choosing a look calls `onChange` and then `onClose`.
- Props:
  - `StartScreen` and `GameScreen`: add `onLookChange?: (id: LookId) => void`. The picker or menu item appears only when it's given.
  - `CornerControls`: add `onOpenLook?: () => void`, which adds a menu item `Change look`. It stays enabled while a wheel spins, because changing the look never affects the game.
- App: `handleLookChange(id)` calls `saveLook(storage, id)`, then applies the look. If `document.startViewTransition` exists, it applies the look inside `startViewTransition(() => flushSync(() => setLookId(id)))`; otherwise it calls `setLookId(id)` directly. `transitions.css` sets `::view-transition-old(root), ::view-transition-new(root) { animation-duration: .4s }`.

- [ ] **Step 1: Write the failing tests.**

| Test | Assertion |
|---|---|
| `start screen lists the three looks` | buttons `Game Show Stage`, `Cozy Classic`, `Winter Night Lights`; the first has `aria-pressed="true"` |
| `start screen picks a look` | clicking `Cozy Classic` calls `onLookChange('cozy')` |
| `menu changes the look mid-game` (GameScreen) | `Menu` → `Change look` → dialog `Change look` → `Winter Night Lights`; `onLookChange('winter')` is called and the dialog closes |
| `App applies and saves the choice` | click `Cozy Classic`; `<html data-look="cozy">` and `s.getItem('gift-exchange:look') === 'cozy'`; re-rendering App with the same storage keeps `cozy` |
| `switching look mid-spin keeps the result` (Review Focus 1) | App with `spinDurationMs={200}`, `random={sequence(1)}` and players Ana, Ben, Carla. Click START, then `SPIN!`, and while it spins open `Menu` → `Change look` → `Cozy Classic`. After the spin, the banner shows `PICK A GIFT` and `Ben` (Cozy shows names as typed), `<html data-look="cozy">`, and Undo goes back to `WHO'S NEXT?` in a single step (only one action was recorded) |
| `blocked storage still switches` (Review Focus 4) | App with `storage={null}`: click `Winter Night Lights`; `<html data-look="winter">`, with no error |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/looks src/screens src/App.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** everything above. Style the picker and the dialog with the look variables.
- [ ] **Step 4: Run and confirm it passes.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat(looks): look picker on the start screen and in-game menu`.

---

### Task 8: Fullscreen and keep-awake

**Files:**
- Create: `src/ui/fullscreen.ts`, `src/ui/fullscreen.test.tsx`, `src/ui/wakeLock.ts`, `src/ui/wakeLock.test.ts`
- Modify: `CornerControls.tsx`, `StartScreen.tsx`, `EndScreen.tsx`, `App.tsx` (+test)

**Interfaces:**
- Produces (`fullscreen.ts`):
  - `isFullscreenSupported(doc: Document = document): boolean`: true only when `doc.fullscreenEnabled === true` and `doc.documentElement.requestFullscreen` is a function.
  - `toggleFullscreen(doc: Document = document): Promise<void>`: requests fullscreen when `doc.fullscreenElement` is null, otherwise exits. Rejections are caught with `console.warn`.
  - `useFullscreen(doc?: Document): { supported: boolean; active: boolean; toggle(): void }`: tracks `fullscreenchange`.
  - `FullscreenButton(): JSX.Element | null`: `null` when unsupported. Otherwise a `corner-btn` with `aria-label` `Full screen` or `Exit full screen`.
  - Placed in the CornerControls (TV and phone), the start screen top-right corner and the end screen top-right corner.
- Produces (`wakeLock.ts`): `useWakeLock(active: boolean, nav: Navigator = navigator, doc: Document = document): void`.
  - While active and the page is visible, it holds `nav.wakeLock.request('screen')`.
  - On `visibilitychange` back to visible, it requests again if the lock was released.
  - When it becomes inactive or unmounts, it releases.
  - If the API is missing or the request rejects, it silently does nothing.
- App:
  - `useWakeLock(view === 'game' && history !== null)` (covers both the game and end screens).
  - A global `keydown` listener: `f` or `F`, with no modifiers, while not typing (see `isTypingTarget` in Task 9; implement it here if Task 9 isn't done) and with no `[role="dialog"]` open, calls `toggleFullscreen()`.

- [ ] **Step 1: Write the failing tests.**

| Test | Assertion |
|---|---|
| `support detection` | false for `{ fullscreenEnabled: false }` and for a missing `requestFullscreen`; true when both are present |
| `toggle enters and exits` | with fakes, it calls `requestFullscreen` when not active and `exitFullscreen` when active; a rejected promise doesn't throw |
| `button hidden when unsupported` | in jsdom by default, no `Full screen` button |
| `button shown when supported` | stub `document.fullscreenEnabled = true` and `documentElement.requestFullscreen = vi.fn(async () => {})`; clicking `Full screen` calls it |
| `wake lock held while active` | a fake `nav.wakeLock.request` is called with `'screen'`; after the sentinel's release and a `visibilitychange` (visible), it's called again; switching to inactive calls `sentinel.release` |
| `wake lock is optional` | a `nav` without `wakeLock` doesn't throw; a rejected request doesn't throw |
| `F toggles fullscreen except while typing` (App) | with the fullscreen stubs, `keydown` `f` on `document.body` calls `requestFullscreen`; `f` typed into `Add a player` does not |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/ui src/App.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** everything above.
- [ ] **Step 4: Run and confirm it passes.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat(ui): fullscreen button, F key, and keep the screen awake`.

---

### Task 9: Keyboard and clicker shortcuts

**Files:**
- Create: `src/screens/game/shortcuts.ts`, `src/screens/game/shortcuts.test.ts`
- Modify: `GameScreen.tsx` (+test), `StealOff.tsx` (+test), `CornerControls.tsx`

**Interfaces:**
- Produces:

```ts
export type ShortcutCommand = 'primary' | 'steal' | 'undo' | 'mute' | 'fullscreen';
export interface KeyLike { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }
export function commandForKey(e: KeyLike): ShortcutCommand | null;
// ' ' | 'Enter' | 'ArrowRight' | 'PageDown' (no modifiers) → 'primary'; 's'/'S' → 'steal'; 'u'/'U' → 'undo';
// 'z'/'Z' with ctrlKey or metaKey → 'undo'; 'm'/'M' → 'mute'; 'f'/'F' → 'fullscreen';
// altKey → null; ctrl/meta + anything else → null; everything else (incl. 'ArrowLeft', 'PageUp', 'Backspace') → null
export function isTypingTarget(target: EventTarget | null): boolean; // input, textarea, select, or contenteditable
```

- `StealOff` props: add `spinSignal?: number`. Each new value runs the same code as clicking SPIN!, with the same double-tap guard.
- GameScreen:
  - Listens to `keydown` on `window` in the capture phase.
  - It ignores the event when `isTypingTarget`, when a pop-up is open (the picker, add player, the menu, the look dialog, the claims dialog, or any `[role="dialog"]`), when a wheel is spinning, or when the command is `null` or `'fullscreen'` (App handles that one).
  - Otherwise it calls `preventDefault()` and `stopPropagation()`, then:
    - `primary`:
      - pickName → `startSpin('names')`;
      - pickGift → `handleSpinAgain()` while the STOLEN! overlay shows, otherwise `startSpin('gifts')`;
      - stealWindow → `onAction({ type: 'noSteal' })`;
      - stealOff → increase `spinSignal`.
    - `steal` → opens the picker in stealWindow when anyone is eligible.
    - `undo` → `onUndo()` when `canUndo`.
    - `mute` → `onToggleMute()`.
- The menu gets a `Keyboard shortcuts` section with exactly these lines: `Space or → — Spin / next`, `S — Steal!`, `U — Undo`, `M — Mute`, `F — Full screen`.

- [ ] **Step 1: Write the failing tests.**

```ts
// shortcuts.test.ts
import { describe, it, expect } from 'vitest';
import { commandForKey, isTypingTarget } from './shortcuts';
const k = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) =>
  commandForKey({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });
describe('shortcuts', () => {
  it('maps keys to commands', () => {
    for (const key of [' ', 'Enter', 'ArrowRight', 'PageDown']) expect(k(key)).toBe('primary');
    expect(k('s')).toBe('steal'); expect(k('S')).toBe('steal');
    expect(k('u')).toBe('undo'); expect(k('z', { ctrlKey: true })).toBe('undo'); expect(k('z', { metaKey: true })).toBe('undo');
    expect(k('m')).toBe('mute'); expect(k('f')).toBe('fullscreen');
  });
  it('ignores back keys and modified keys', () => {
    for (const key of ['ArrowLeft', 'PageUp', 'Backspace', 'z', 'x']) expect(k(key)).toBeNull();
    expect(k('s', { ctrlKey: true })).toBeNull(); expect(k(' ', { altKey: true })).toBeNull();
  });
  it('knows when someone is typing', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true);
    expect(isTypingTarget(document.createElement('button'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
```

  GameScreen tests (`spinDurationMs={0}` unless stated; send keys with `fireEvent.keyDown(window, { key })`):

  | Test | Assertion |
  |---|---|
  | `Space spins the names wheel` | `sequence(1)`: Space calls `onAction({type:'nameLanded', name:'Ben'})` |
  | `Space with Undo focused only spins` (Review Focus 3) | `canUndo`, focus the `Undo` button, then `user.keyboard(' ')`; `onAction` is called with nameLanded once and `onUndo` is not called |
  | `back keys do nothing` | ArrowLeft, PageUp and Backspace leave `onAction` and `onUndo` uncalled |
  | `steal window: Space is NO STEAL, S opens the picker` | Space calls `noSteal`; in a fresh render, `s` shows the dialog `WHO'S STEALING GIFT #2?` |
  | `Space spins again after STOLEN!` | after-steal state with `sequence(0)`: Space calls `onAction({type:'giftLanded', …})` |
  | `Space spins the steal-off` | stealOff state with `sequence(1)`: Space calls `stealOffLanded` with `contenders[1]` |
  | `no shortcuts while a pop-up is open or a wheel spins` | picker open: Space does nothing. `spinDurationMs=200`: Space twice gives one `onAction` |
  | `U undoes, M mutes` | `u` calls `onUndo` (with `canUndo`); `m` calls `onToggleMute` |
  | `menu lists the shortcuts` | `Menu` shows `S — Steal!` |

- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/screens/game src/screens/steal`. Expected: FAIL.
- [ ] **Step 3: Implement** everything above. If Task 8 created its own typing check, switch the App `F` handler to `isTypingTarget`.
- [ ] **Step 4: Run and confirm they pass.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat(game): keyboard and presenter-clicker shortcuts`.

---

### Task 10: Copy results and the full claims list

**Files:**
- Create: `src/screens/end/results.ts`, `src/screens/end/results.test.ts`, `src/screens/end/EndScreen.test.tsx`, `src/screens/game/ClaimsDialog.tsx`
- Modify: `EndScreen.tsx`, `EndScreen.css`, `Claims.tsx`, `GameScreen.css`, `GameScreen.test.tsx`

**Interfaces:**
- Produces: `formatResults(state: GameState): string`. The first line is `${state.title} - who got what`, followed by one line per claim, sorted by gift: `#${gift} ${player}`, plus ` (stole from ${stoleFrom})` when stolen. Lines are joined with `\n`.
- Produces: `ClaimsDialog({ claims, onClose }: { claims: Claim[]; onClose(): void })`.
  - `role="dialog"`, `aria-label="Who has what"`, root class `claims-dialog`.
  - Heading `WHO HAS WHAT (${claims.length})`.
  - Lists every claim in `claims` order (oldest first) using the existing `formatClaim` text, which moves to `Claims.tsx` exports.
  - A `CLOSE` button; Esc and a backdrop click also close it.
- `Claims` (TV): the ticker becomes `<button type="button" className="claims-ticker" aria-label="Show all claimed gifts">` and opens `ClaimsDialog`. The phone drawer is unchanged.
- EndScreen: a `COPY RESULTS` button calls `navigator.clipboard.writeText(formatResults(state))`.
  - On success, show the status text `Copied! Paste it in your group chat.`
  - If the API is missing or the call rejects, show `Couldn't copy automatically. Select the text and copy it.` plus `<textarea readOnly aria-label="Results text">` containing the text.

- [ ] **Step 1: Write the failing tests.**

```ts
// results.test.ts
import { it, expect } from 'vitest';
import { formatResults } from './results';
import { createGame, applyAction } from '../../game/engine';
import type { Action } from '../../game/types';
it('formats results by gift number with steal notes', () => {
  const steps: Action[] = [
    { type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 2 }, { type: 'steal', stealers: ['Ben'] },
    { type: 'giftLanded', gift: 3 }, { type: 'noSteal' }, { type: 'nameLanded', name: 'Carla' }, { type: 'giftLanded', gift: 1 }, { type: 'noSteal' },
  ];
  const s = steps.reduce(applyAction, createGame('Office Party', ['Ana', 'Ben', 'Carla']));
  expect(formatResults(s)).toBe('Office Party - who got what\n#1 Carla\n#2 Ben (stole from Ana)\n#3 Ana');
});
```

  Component tests:

  | Test | Assertion |
  |---|---|
  | `copy results succeeds` (EndScreen) | stub `navigator.clipboard.writeText` to resolve; clicking `COPY RESULTS` calls it with `formatResults(state)` and shows `Copied! Paste it in your group chat.` |
  | `copy results falls back` | the stub rejects; the message shows, and the `Results text` textarea has value `formatResults(state)` |
  | `ticker opens the full list` (GameScreen) | in a state with 8 claims, clicking `Show all claimed gifts` opens the dialog `Who has what`, listing all 8 entries and the heading `WHO HAS WHAT (8)`; Esc closes it |

- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/screens/end src/screens/game`. Expected: FAIL.
- [ ] **Step 3: Implement** everything above.
- [ ] **Step 4: Run and confirm they pass.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat: copy results for the group chat and full claims list`.

---

### Task 11: Comma-separated names and shuffled names wheel

**Files:**
- Modify: `src/game/names.ts` (+test), `src/screens/start/StartScreen.tsx` (+test), `src/screens/game/AddPlayerDialog.tsx`, `GameScreen.test.tsx`, `src/game/engine.ts` (+test), `src/App.tsx`, `src/App.test.tsx`, `src/test/fakes.ts`

**Interfaces:**
- `parseNameList(text: string): string[]` now splits on `/[\r\n,;]+/`. Normalising and dropping blanks work as before.
- `createGame(title: string, players: readonly string[], shuffle?: RandomIndex): GameState`.
  - Without `shuffle`, nothing changes.
  - With `shuffle`, `namesWheel` is this shuffle of the normalised players; `players` keeps join order:

```ts
const wheel = [...normalizedPlayers];
for (let i = wheel.length - 1; i > 0; i--) { const j = shuffle(i + 1); [wheel[i], wheel[j]] = [wheel[j], wheel[i]]; }
```

- App props: add `shuffleRandom?: RandomIndex`, defaulting to `randomIndex`. It's passed to `createGame` on every start, restart and new game.
- `fakes.ts`: add `export const keepOrder: RandomIndex = (n) => n - 1;`, which leaves the shuffle in join order.
- StartScreen:
  - On submit, `parseNameList(inputValue)`. Two or more names go through the existing list flow (`addNames` plus the `Added {a}.` / `Skipped …` message, then the box is cleared). One name goes through today's single-name flow.
  - The paste handler takes over when the text matches `/[\r\n,;]/`.
- AddPlayerDialog: if the input contains `,` or `;`, show the inline error `Add one player at a time.` and don't call `onAdd`.

- [ ] **Step 1: Write the failing tests.**

```ts
// names.test.ts (add)
it('splits pasted chat lists on commas and semicolons', () =>
  expect(parseNameList('Ana, Ben;Carla\r\nDan,,')).toEqual(['Ana', 'Ben', 'Carla', 'Dan']));
// engine.test.ts (add)
import { keepOrder, sequence } from '../test/fakes';
it('shuffles only the names wheel when asked', () => {
  expect(createGame('t', ['A', 'B', 'C', 'D'], keepOrder).namesWheel).toEqual(['A', 'B', 'C', 'D']);
  const g = createGame('t', ['A', 'B', 'C', 'D'], sequence(0, 0, 0));
  expect(g.namesWheel).toEqual(['B', 'C', 'D', 'A']);
  expect(g.players).toEqual(['A', 'B', 'C', 'D']);
});
```

  Component and App tests:

  | Test | Assertion |
  |---|---|
  | `typed comma list adds each name` (StartScreen) | type `Zoe, Yuri{Enter}`; the `Remove Zoe` and `Remove Yuri` buttons exist and `Added 2.` shows |
  | `pasted comma list without line breaks` | paste `Zoe, Yuri`; both are added |
  | `add player rejects lists` (GameScreen menu) | type `Zoe, Yuri` and click `ADD`; `Add one player at a time.` shows and `onAction` is not called |
  | `App shuffles the names wheel` | `shuffleRandom={sequence(0, 0)}`, players Ana, Ben, Carla, START: the labels in `[data-wheel="names"]` are `['Ben', 'Carla', 'Ana']` |
  | `every new game reshuffles` | `shuffleRandom={vi.fn(keepOrder)}` with 3 players: after START it was called 2 times; after Menu → Restart game → RESTART → START, 4 times |

  Update every existing `render(<App …>)` in `App.test.tsx` to pass `shuffleRandom={keepOrder}`, so their name picks stay as written.
- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/game src/screens src/App.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** everything above.
- [ ] **Step 4: Run and confirm they pass.** `npm test`: all green.
- [ ] **Step 5: Commit** with message `feat: comma-separated name lists and shuffled names wheel`.

---

### Task 12: Check every look on real screen sizes

**Files:** none expected. If you find a bug, write a failing test in the owning task's test file, fix it, and commit.

- [ ] **Step 1: Gates.** `npm test` all green; `npm run build` exits 0; `git status` clean.
- [ ] **Step 2: Visual QA** with `npm run preview` in a real browser. For **each look** at 1920×1080, 1280×720 and 390×844:
  - start screen, a names spin, a gift spin, a steal, a steal-off, and the end screen with 25 players;
  - no page scroll on the TV sizes;
  - every `[data-testid=wheel-label]` measures at least 18 px tall at 1080p with 25 players;
  - Game Show Stage matches the live site except for the backdrop;
  - Cozy and Winter match the mockups.
- [ ] **Step 3: Motion QA.**
  - With DevTools CPU throttling off, a spin averages under 20 ms per frame (measure with a rAF delta loop in the console).
  - With 6× throttling, the app switches to `data-motion="lite"` within a few seconds and the spin stays smooth.
  - With "Emulate CSS prefers-reduced-motion: reduce", the backdrop is still, and there's no shake and no sparkles.
- [ ] **Step 4: Quality-of-life QA.**
  - Fullscreen button and F key; the screen stays awake (Chrome DevTools > Sensors doesn't apply, so check that no error is logged).
  - Space, →, PageDown, S, U, M and F through a whole round; ←, PageUp and Backspace do nothing.
  - COPY RESULTS, a comma-separated paste, the claims dialog, and shuffled names.
- [ ] **Step 5: Stop.** Report what was built, the test and build results, the QA findings, and any spec deviations. Don't push.

---

## After implementation (planning session, not the implementing agent)

1. **Finish the branch** with superpowers:finishing-a-development-branch: verify the tests and the build, then push `feat/looks-motion-qol` and open a PR, or whatever the user chooses. Pushes, PRs and merges need the user's go-ahead.
2. **Railway:** merging to `main` redeploys automatically. Verify the deploy reaches SUCCESS and that https://exchangegift.up.railway.app serves the new build, for example that `<html data-look>` is set after load and the bundle contains `Winter Night Lights`.
