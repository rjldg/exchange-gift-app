# Exchange Gift App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A game-show-style gift exchange web app (names wheel, gift wheel, steals, steal-off wheel) that one host runs on a TV or phone, hosted on Railway.

**Architecture:** A static single-page app; all game state lives in the browser. A pure TypeScript rules module (state + action → new state, with invariant checks) sits under thin React screens. Undo is a history stack. Progress is saved to `localStorage` after every action. Wheels are SVG, animated frame by frame. Sounds are generated with Web Audio. Railway serves the built files with `serve`.

**Tech Stack:** Vite 8, React 19, TypeScript 7 (template defaults), Vitest 5 + jsdom + Testing Library, @fontsource (Bungee, Montserrat), canvas-confetti, serve (runtime static server).

**Spec:** `docs/superpowers/specs/2026-12-03-exchange-gift-app-design.md`. Visual reference: the approved mockups in `docs/superpowers/specs/mockups/`. Open them in a browser; they hold the exact CSS values.

## Global Constraints

- Work on branch `feat/gift-exchange-app` and commit after each task. Never commit to `main`.
- **Never push, open PRs, merge or deploy.** Stop after Task 12. Finishing the branch and deploying happen in the planning session (see "After implementation").
- `package.json` `"engines": { "node": ">=22.12" }`. Local Node is v24.
- Nothing loads from the network after the page loads: fonts come from `@fontsource/*` imports, sounds are synthesized, no CDNs.
- TypeScript runs with `erasableSyntaxOnly`: no `enum`, no `namespace`, no constructor parameter properties. Use string-union types.
- No `alert` / `confirm` / `prompt`. Every confirmation uses the in-app `ConfirmDialog`.
- Default title `Gift Exchange`; title max **40** characters; name max **24** characters.
- Sample players, in order: `Ana, Ben, Carla, Dan, Ella, Felix, Gabby, Hannah, Ivan, Jasmine, Kyle, Lia, Miguel, Nina, Oscar, Paula, Quinn, Rafael, Sofia, Tom, Uma, Vince, Wendy, Xander, Yumi`.
- Slice palette `#e63946/#ffffff`, `#fff4e0/#b0122a`, `#1d9a6c/#ffffff`, `#f4c430/#4a2a00`, `#1e6fd9/#ffffff` (fill/text). Neighbouring slices never share a colour.
- Fonts: Bungee 400 for titles, buttons and big names; Montserrat 600/700/800 for labels and body text.
- Spins last **5500 ms**, ease out, pointer at 12 o'clock. The result comes from `crypto.getRandomValues` **before** the animation starts.
- Layout: **TV** when `(orientation: landscape) and (min-width: 900px)`, otherwise **phone**. The TV layout is a 16:9 canvas sized with `--u: min(1cqw, calc(100cqh / 56.25))` inside a `container-type: size` stage, so it never scrolls. Nothing inside the canvas may set `container-type`.
- Styling comes from the mockups (`layout.html` option B, `steal-flow.html`, `start-screen.html`, `visual-style.html` option C). A mockup value of `Xcqw` becomes `calc(var(--u) * X)`.
- `localStorage` keys: `gift-exchange:game`, `gift-exchange:setup`, `gift-exchange:muted`. Saved game format: `{ version: 1, history }`.

## Review Focus

1. **Double taps while a wheel is turning** (SPIN!, SPIN AGAIN!, steal-off SPIN!) must give exactly one spin and one result. Test in Task 10.
2. **Messy pasted lists** (Windows `\r\n`, blank lines, stray spaces, a duplicate in different case, names over 24 characters) must become clean names plus a clear "skipped" message. Tests in Tasks 2 and 8.
3. **Reload in any phase** (steal window, mid steal-off, right after STOLEN!, game over): Resume must return to that exact moment. Tests in Tasks 4 and 11.
4. **Blocked, full or junk storage:** the game must still be playable, the host is told progress can't be saved or the old save was unreadable, and the screen is never blank. Tests in Tasks 4 and 11.
5. **The last turns** (nobody left to steal, or the last name steals): no STEAL! button, "SEE RESULTS ▸" is shown, and the end screen lists every player exactly once. Tests in Tasks 3, 10 and 11.

---

## File Structure

```
.gitignore                     template + .superpowers/
index.html                     title, theme-color, favicon
package.json, tsconfig*.json, vite.config.ts (vitest config inside)
public/favicon.svg             gift icon
docs/superpowers/specs/mockups/*.html   copied design references
src/main.tsx                   fonts + theme + <App/>
src/App.tsx                    view routing, history, persistence, sound, errors
src/styles/theme.css           tokens, fonts, stage/canvas, buttons, beams
src/game/types.ts              GameState, Phase, Claim, Action, GameRuleError
src/game/names.ts              name rules, sample names, paste parsing
src/game/engine.ts             createGame, applyAction, assertInvariants, eligibleStealers
src/game/history.ts            undo stack
src/game/persistence.ts        localStorage save/load (game, setup draft, mute)
src/game/random.ts             unbiased crypto random index
src/wheel/geometry.ts          slice maths, colours, label sizing, SVG paths
src/wheel/spin.ts              easing + requestAnimationFrame driver
src/wheel/Wheel.tsx, Wheel.css SVG wheel (names / gifts / stealOff variants)
src/sound/sound.ts             Web Audio effects + mute + tick throttle
src/effects/confetti.ts        confetti bursts
src/ui/ConfirmDialog.tsx       in-app confirm
src/ui/ErrorBoundary.tsx       render-crash fallback
src/screens/start/StartScreen.tsx, .css
src/screens/steal/StealPicker.tsx, StealOff.tsx, StolenOverlay.tsx, steal.css
src/screens/game/GameScreen.tsx, CornerControls.tsx, Claims.tsx, AddPlayerDialog.tsx, useLayout.ts, GameScreen.css
src/screens/end/EndScreen.tsx, .css
src/test/setup.ts, src/test/fakes.ts
Tests sit next to their files as *.test.ts(x); the full-flow tests are in src/App.test.tsx.
```

---

### Task 1: Project scaffold and tooling

**Files:**
- Create: `package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `.gitignore`, `public/favicon.svg`, `src/main.tsx`, `src/App.tsx` (placeholder), `src/test/setup.ts`, `src/App.test.tsx` (smoke)
- Commit alongside: `docs/superpowers/` (spec, plan, mockups), if it isn't already committed

**Interfaces:**
- Produces: `npm test` (`vitest run`), `npm run build` (`tsc -b && vite build`), `npm run dev`, `npm run preview`, `npm start` (`serve -s dist`, which reads `$PORT`). Test setup: jest-dom matchers, `canvas-confetti` mocked globally, Testing Library cleanup after each test.

- [ ] **Step 1: Branch.** `git checkout -b feat/gift-exchange-app`
- [ ] **Step 2: Scaffold the Vite template in the scratchpad**, then copy `package.json, tsconfig.json, tsconfig.app.json, tsconfig.node.json, vite.config.ts, index.html, .gitignore, src/main.tsx` into the repo root. Don't copy the README, `src/App.css`, `src/assets`, `public/icons.svg` or `.oxlintrc.json`.
  Run: `npm create vite@latest <scratchpad>/app -- --template react-ts --no-interactive`
- [ ] **Step 3: Edit `package.json`:**
  - set `name: "exchange-gift-app"`;
  - remove the `lint` script and `oxlint`;
  - scripts: `"test": "vitest run"`, `"test:watch": "vitest"`, `"start": "serve -s dist"`;
  - add the `engines` entry from Global Constraints.

  Then install:
  `npm install @fontsource/bungee @fontsource/montserrat canvas-confetti serve`
  `npm install -D vitest jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @types/canvas-confetti`
- [ ] **Step 4: Configure Vitest.** In `vite.config.ts`, use `defineConfig` from `vitest/config` and add `test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] }`. Tests import `describe`, `it`, `expect` and `vi` from `vitest` (no globals).
- [ ] **Step 5: Write `src/test/setup.ts`:**
  - `import '@testing-library/jest-dom/vitest'`;
  - `afterEach(cleanup)`;
  - `vi.mock('canvas-confetti', () => ({ default: vi.fn() }))`;
  - if `window.requestAnimationFrame` is undefined, polyfill it and `cancelAnimationFrame` with `setTimeout(cb, 16)` / `clearTimeout`.
- [ ] **Step 6: Write the failing smoke test** `src/App.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import App from './App';

it('renders the app shell', () => {
  render(<App />);
  expect(screen.getByText('Gift Exchange')).toBeInTheDocument();
});
```

- [ ] **Step 7: Run it and confirm it fails.** `npx vitest run src/App.test.tsx`. Expected: FAIL (the template App doesn't render "Gift Exchange").
- [ ] **Step 8: Make it pass.** Replace `src/App.tsx` with a placeholder `<h1>Gift Exchange</h1>`. In `src/main.tsx`, drop the `index.css` import. In `index.html`, set `<title>Gift Exchange</title>`, add `<meta name="theme-color" content="#5e0b17">`, and point the favicon at `public/favicon.svg` (a simple red box with a gold ribbon).
- [ ] **Step 9: Housekeeping.** Append `.superpowers/` (local brainstorming files) to `.gitignore`.
- [ ] **Step 10: Verify.**
  - `npm test`: 1 passed.
  - `npm run build`: exits 0 and creates `dist/index.html`.
  - `git status`: no `.superpowers/`, `node_modules/` or `dist/`.
- [ ] **Step 11: Commit.** `git add -A && git commit -m "chore: scaffold Vite React app with Vitest and bundled fonts"`

---

### Task 2: Player names

**Files:** Create `src/game/names.ts`, `src/game/names.test.ts`

**Interfaces:**
- Produces:
  - `SAMPLE_NAMES: readonly string[]`
  - `MAX_NAME_LENGTH = 24`
  - `normalizeName(raw: string): string`: trims and collapses internal whitespace.
  - `nameKey(name: string): string`: `normalizeName(name).toLocaleLowerCase()`.
  - `type NameCheck = { ok: true; name: string } | { ok: false; reason: string }`
  - `checkNewName(raw: string, existing: readonly string[]): NameCheck`
  - `parseNameList(text: string): string[]`
  - `type AddNamesResult = { players: string[]; added: string[]; skipped: { name: string; reason: string }[] }`
  - `addNames(existing: readonly string[], raw: readonly string[]): AddNamesResult`
- Exact reason copy:
  - `Type a name first.`
  - `Names can be up to 24 characters.`
  - `${existingName} is already in, so add a last initial.` (`existingName` is the stored spelling)

- [ ] **Step 1: Write the failing tests:**

```ts
import { describe, it, expect } from 'vitest';
import { SAMPLE_NAMES, MAX_NAME_LENGTH, normalizeName, nameKey, checkNewName, parseNameList, addNames } from './names';

describe('names', () => {
  it('has the 25 sample names A–Y', () => {
    expect(SAMPLE_NAMES).toEqual(['Ana','Ben','Carla','Dan','Ella','Felix','Gabby','Hannah','Ivan','Jasmine','Kyle','Lia','Miguel','Nina','Oscar','Paula','Quinn','Rafael','Sofia','Tom','Uma','Vince','Wendy','Xander','Yumi']);
  });
  it('normalizes whitespace', () => expect(normalizeName('  Ana   Rose \t')).toBe('Ana Rose'));
  it('compares names ignoring case and spaces but not accents', () => {
    expect(nameKey(' ANA ')).toBe(nameKey('ana'));
    expect(nameKey('José')).not.toBe(nameKey('Jose'));
  });
  it('accepts a new name, normalized', () => expect(checkNewName('  Zoe ', ['Ana'])).toEqual({ ok: true, name: 'Zoe' }));
  it('rejects blanks', () => expect(checkNewName('   ', [])).toEqual({ ok: false, reason: 'Type a name first.' }));
  it('rejects names over 24 characters', () => {
    expect(MAX_NAME_LENGTH).toBe(24);
    expect(checkNewName('A'.repeat(24), []).ok).toBe(true);
    expect(checkNewName('A'.repeat(25), [])).toEqual({ ok: false, reason: 'Names can be up to 24 characters.' });
  });
  it('rejects duplicates, naming the stored spelling', () =>
    expect(checkNewName('ana', ['Ana'])).toEqual({ ok: false, reason: 'Ana is already in, so add a last initial.' }));
  it('parses pasted lists with \\r\\n and blank lines', () =>
    expect(parseNameList('Ana\r\n\r\n  Ben  \nCarla\n')).toEqual(['Ana', 'Ben', 'Carla']));
  it('adds many, reporting each skip with its reason', () => {
    const r = addNames(['Ana'], ['Ben', 'ana', 'B'.repeat(30), 'ben']);
    expect(r.players).toEqual(['Ana', 'Ben']);
    expect(r.added).toEqual(['Ben']);
    expect(r.skipped).toEqual([
      { name: 'ana', reason: 'Ana is already in, so add a last initial.' },
      { name: 'B'.repeat(30), reason: 'Names can be up to 24 characters.' },
      { name: 'ben', reason: 'Ben is already in, so add a last initial.' },
    ]);
  });
});
```

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/game/names.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `src/game/names.ts`** with the interfaces above. The length check counts characters after `normalizeName`.
- [ ] **Step 4: Run and confirm it passes.** Same command. Expected: 9 passed.
- [ ] **Step 5: Commit** `src/game/names.ts src/game/names.test.ts` with message `feat(game): player name rules and paste parsing`.

---

### Task 3: Game rules engine

**Files:** Create `src/game/types.ts`, `src/game/engine.ts`, `src/game/engine.test.ts`

**Interfaces:**
- Consumes: `normalizeName`, `nameKey`, `checkNewName` (Task 2).
- Produces (`types.ts`):

```ts
export interface Claim { player: string; gift: number; stoleFrom?: string }
export type Phase =
  | { kind: 'pickName' }
  | { kind: 'pickGift'; player: string; stolen?: { by: string; gift: number } }
  | { kind: 'stealWindow'; player: string; gift: number }
  | { kind: 'stealOff'; player: string; gift: number; contenders: string[] }
  | { kind: 'over' };
export interface GameState {
  title: string;
  players: string[];      // join order, includes late joiners
  namesWheel: string[];   // join order minus picked players and stealers
  giftWheel: number[];    // ascending
  claims: Claim[];        // current holdings, oldest first
  nextGift: number;       // number for the next late joiner (= players.length + 1)
  phase: Phase;
}
export type Action =
  | { type: 'nameLanded'; name: string }
  | { type: 'giftLanded'; gift: number }
  | { type: 'noSteal' }
  | { type: 'steal'; stealers: string[] }
  | { type: 'stealOffLanded'; winner: string }
  | { type: 'addPlayer'; name: string };
export class GameRuleError extends Error { /* name = 'GameRuleError' */ }
```

- Produces (`engine.ts`):
  - `DEFAULT_TITLE = 'Gift Exchange'`
  - `MAX_TITLE_LENGTH = 40`
  - `createGame(title: string, players: readonly string[]): GameState`: trims the title (blank becomes `DEFAULT_TITLE`) and cuts it to 40 characters. Names are normalized. Throws `GameRuleError` for fewer than 2 players, or if any name fails `checkNewName` against the names before it.
  - `applyAction(state: GameState, action: Action): GameState`: pure, never mutates its input. Throws `GameRuleError` for an action in the wrong phase or a value that isn't on the wheel. Calls `assertInvariants` on the result before returning it.
  - `assertInvariants(state: GameState): void`
  - `eligibleStealers(state: GameState): string[]`: the `namesWheel` while the phase is `stealWindow`; `[]` otherwise.
- Transitions (spec section 3):
  - **`nameLanded`** (pickName): remove the name from `namesWheel`, then go to `pickGift{player}`.
  - **`giftLanded`** (pickGift): remove the gift from `giftWheel`, add `{player, gift}` to `claims`, then go to `stealWindow{player, gift}`.
  - **`noSteal`** (stealWindow): go to `over` if `namesWheel` is empty, otherwise to `pickName`.
  - **`steal`** (stealWindow): the stealers must be non-empty, have no duplicates (by `nameKey`), and all be on `namesWheel`.
    - One stealer: perform the steal.
    - Two or more: go to `stealOff{player, gift, contenders: stealers}`.
  - **`stealOffLanded`** (stealOff): the winner must be one of the contenders; perform the steal.
  - **Performing a steal by S:**
    - remove S from `namesWheel`;
    - remove the claim `{player: P, gift: G}`;
    - add `{player: S, gift: G, stoleFrom: P}` to `claims`;
    - go to `pickGift{player: P, stolen: {by: S, gift: G}}`.
  - **`addPlayer`** (any phase except `over`): check the name with `checkNewName` against `players` and throw `GameRuleError(reason)` if it fails. Otherwise add it to `players` and `namesWheel`, add `nextGift` to `giftWheel`, and increase `nextGift` by one.
- `assertInvariants` throws `GameRuleError` with a plain-English message if any of these fail:
  - `players` are unique by `nameKey`, and `nextGift === players.length + 1`;
  - `namesWheel` ⊆ `players`, with no duplicates;
  - every gift from 1 to `nextGift-1` is in exactly one of `giftWheel` or `claims`;
  - claim players are unique;
  - (players without a claim) equals (`namesWheel` plus the `pickGift` player);
  - `giftWheel.length` equals the number of players without a claim;
  - **pickGift:** the player has no claim and isn't on `namesWheel`;
  - **stealWindow and stealOff:** the claim `{player, gift}` exists;
  - **stealOff:** there are at least 2 unique contenders, all of them on `namesWheel`;
  - **over:** both wheels are empty.

- [ ] **Step 1: Write the failing tests** in `engine.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { createGame, applyAction, assertInvariants, eligibleStealers } from './engine';
import { GameRuleError, type GameState, type Action } from './types';

const P3 = ['Ana', 'Ben', 'Carla'];
const play = (s: GameState, ...a: Action[]) => a.reduce(applyAction, s);
const landed = (players: string[], name: string, gift: number) =>
  play(createGame('t', players), { type: 'nameLanded', name }, { type: 'giftLanded', gift });

describe('createGame', () => {
  it('numbers gifts 1..N and puts everyone on the names wheel', () =>
    expect(createGame('Party', P3)).toEqual({ title: 'Party', players: P3, namesWheel: P3, giftWheel: [1, 2, 3], claims: [], nextGift: 4, phase: { kind: 'pickName' } }));
  it('defaults a blank title and caps it at 40', () => {
    expect(createGame('  ', P3).title).toBe('Gift Exchange');
    expect(createGame('x'.repeat(50), P3).title).toBe('x'.repeat(40));
  });
  it('needs 2+ unique players', () => {
    expect(() => createGame('t', ['Ana'])).toThrow(GameRuleError);
    expect(() => createGame('t', ['Ana', ' ana'])).toThrow(GameRuleError);
  });
});

describe('a turn', () => {
  it('picking a name takes it off the wheel', () => {
    const g = play(createGame('t', P3), { type: 'nameLanded', name: 'Ben' });
    expect(g.namesWheel).toEqual(['Ana', 'Carla']);
    expect(g.phase).toEqual({ kind: 'pickGift', player: 'Ben' });
  });
  it('landing a gift claims it and opens the steal window', () => {
    const g = landed(P3, 'Ben', 2);
    expect(g.giftWheel).toEqual([1, 3]);
    expect(g.claims).toEqual([{ player: 'Ben', gift: 2 }]);
    expect(g.phase).toEqual({ kind: 'stealWindow', player: 'Ben', gift: 2 });
    expect(eligibleStealers(g)).toEqual(['Ana', 'Carla']);
  });
  it('no steal goes to the next name', () =>
    expect(applyAction(landed(P3, 'Ben', 2), { type: 'noSteal' }).phase).toEqual({ kind: 'pickName' }));
  it('rejects wrong-phase actions and values not on the wheel', () => {
    const g = createGame('t', P3);
    expect(() => applyAction(g, { type: 'giftLanded', gift: 1 })).toThrow(GameRuleError);
    expect(() => applyAction(g, { type: 'nameLanded', name: 'Zed' })).toThrow(GameRuleError);
    expect(() => applyAction(landed(P3, 'Ben', 2), { type: 'nameLanded', name: 'Ana' })).toThrow(GameRuleError);
  });
});

describe('stealing', () => {
  const P4 = ['Ana', 'Ben', 'Carla', 'Dan'];
  it('one stealer takes the gift; the victim spins again', () => {
    const g = applyAction(landed(P4, 'Ana', 1), { type: 'steal', stealers: ['Carla'] });
    expect(g.namesWheel).toEqual(['Ben', 'Dan']);
    expect(g.claims).toEqual([{ player: 'Carla', gift: 1, stoleFrom: 'Ana' }]);
    expect(g.phase).toEqual({ kind: 'pickGift', player: 'Ana', stolen: { by: 'Carla', gift: 1 } });
  });
  it('two or more stealers start a steal-off', () => {
    const g = applyAction(landed(P4, 'Ana', 1), { type: 'steal', stealers: ['Ben', 'Dan'] });
    expect(g.phase).toEqual({ kind: 'stealOff', player: 'Ana', gift: 1, contenders: ['Ben', 'Dan'] });
    expect(g.namesWheel).toEqual(['Ben', 'Carla', 'Dan']);
  });
  it('steal-off winner steals; losers stay on the names wheel', () => {
    const g = play(landed(P4, 'Ana', 1), { type: 'steal', stealers: ['Ben', 'Dan'] }, { type: 'stealOffLanded', winner: 'Dan' });
    expect(g.namesWheel).toEqual(['Ben', 'Carla']);
    expect(g.claims).toEqual([{ player: 'Dan', gift: 1, stoleFrom: 'Ana' }]);
  });
  it("the victim's next gift gets its own window; the stolen gift stays put", () => {
    const g = play(landed(P4, 'Ana', 1), { type: 'steal', stealers: ['Ben'] }, { type: 'giftLanded', gift: 3 });
    expect(g.phase).toEqual({ kind: 'stealWindow', player: 'Ana', gift: 3 });
    expect(g.claims).toEqual([{ player: 'Ben', gift: 1, stoleFrom: 'Ana' }, { player: 'Ana', gift: 3 }]);
    expect(eligibleStealers(g)).toEqual(['Carla', 'Dan']);
  });
  it('only names still on the wheel can steal, once each', () => {
    const w = landed(P4, 'Ana', 1);
    for (const stealers of [['Ana'], [], ['Ben', 'ben']])
      expect(() => applyAction(w, { type: 'steal', stealers })).toThrow(GameRuleError);
  });
  it('steal-off winner must be a contender', () => {
    const g = applyAction(landed(P4, 'Ana', 1), { type: 'steal', stealers: ['Ben', 'Dan'] });
    expect(() => applyAction(g, { type: 'stealOffLanded', winner: 'Carla' })).toThrow(GameRuleError);
  });
});

describe('end of game', () => {
  it('last gift: nobody can steal and no steal ends the game', () => {
    const g = play(createGame('t', ['Ana', 'Ben']), { type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 2 }, { type: 'noSteal' }, { type: 'nameLanded', name: 'Ben' }, { type: 'giftLanded', gift: 1 });
    expect(eligibleStealers(g)).toEqual([]);
    expect(() => applyAction(g, { type: 'steal', stealers: ['Ana'] })).toThrow(GameRuleError);
    expect(applyAction(g, { type: 'noSteal' }).phase).toEqual({ kind: 'over' });
  });
  it('the last name stealing still lets the victim spin the last gift', () => {
    const g = play(landed(['Ana', 'Ben'], 'Ana', 1), { type: 'steal', stealers: ['Ben'] }, { type: 'giftLanded', gift: 2 });
    expect([g.namesWheel, g.giftWheel]).toEqual([[], []]);
    const over = applyAction(g, { type: 'noSteal' });
    expect(over.phase).toEqual({ kind: 'over' });
    expect(() => applyAction(over, { type: 'addPlayer', name: 'Zoe' })).toThrow(GameRuleError);
  });
});

describe('late joiners', () => {
  it('get a name slot and the next gift number', () => {
    const g = play(createGame('t', P3), { type: 'nameLanded', name: 'Ana' }, { type: 'addPlayer', name: ' Zoe ' });
    expect(g.players).toEqual([...P3, 'Zoe']);
    expect(g.namesWheel).toEqual(['Ben', 'Carla', 'Zoe']);
    expect(g.giftWheel).toEqual([1, 2, 3, 4]);
    expect(g.nextGift).toBe(5);
  });
  it('can steal straight away', () =>
    expect(eligibleStealers(applyAction(landed(P3, 'Ana', 1), { type: 'addPlayer', name: 'Zoe' }))).toEqual(['Ben', 'Carla', 'Zoe']));
  it('must be unique', () =>
    expect(() => applyAction(createGame('t', P3), { type: 'addPlayer', name: 'ana' })).toThrow('Ana is already in, so add a last initial.'));
});

describe('invariants', () => {
  it('hold through 200 random games and every player ends with one gift', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rnd = mulberry32(seed);
      const players = Array.from({ length: 2 + Math.floor(rnd() * 11) }, (_, i) => `P${i}`);
      let g = createGame('t', players), late = 0, steps = 0;
      while (g.phase.kind !== 'over') {
        if (++steps > 5000) throw new Error('game did not finish');
        g = applyAction(g, randomLegalAction(g, rnd, () => (late < 5 ? `Late${++late}` : null)));
      }
      expect(g.claims).toHaveLength(g.players.length);
      expect(new Set(g.claims.map((c) => c.gift)).size).toBe(g.players.length);
    }
  });
  it('catch gifts out of step with gift-less players', () =>
    expect(() => assertInvariants({ ...createGame('t', P3), giftWheel: [1, 2] })).toThrow(GameRuleError));
  it('catch a gift both on the wheel and claimed', () => {
    const g = landed(P3, 'Ben', 2);
    expect(() => assertInvariants({ ...g, giftWheel: [1, 2, 3] })).toThrow(GameRuleError);
  });
});

// mulberry32: tiny seeded PRNG for repeatable random games.
function mulberry32(a: number) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Picks any legal action: 3% chance of a late joiner (up to 5), steals 50% of the time with 1–3 random eligible names.
function randomLegalAction(g: GameState, rnd: () => number, lateName: () => string | null): Action {
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
  if (rnd() < 0.03) { const name = lateName(); if (name) return { type: 'addPlayer', name }; }
  switch (g.phase.kind) {
    case 'pickName': return { type: 'nameLanded', name: pick(g.namesWheel) };
    case 'pickGift': return { type: 'giftLanded', gift: pick(g.giftWheel) };
    case 'stealOff': return { type: 'stealOffLanded', winner: pick(g.phase.contenders) };
    case 'stealWindow': {
      const e = [...eligibleStealers(g)].sort(() => rnd() - 0.5);
      return e.length && rnd() < 0.5 ? { type: 'steal', stealers: e.slice(0, 1 + Math.floor(rnd() * Math.min(3, e.length))) } : { type: 'noSteal' };
    }
    default: throw new Error('no actions after game over');
  }
}
```

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/game/engine.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `src/game/types.ts` and `src/game/engine.ts`** with the interfaces, transitions and invariants above.
- [ ] **Step 4: Run and confirm it passes.** Same command. Expected: all pass.
- [ ] **Step 5: Commit** `src/game/types.ts src/game/engine.ts src/game/engine.test.ts` with message `feat(game): rules engine with steals, steal-offs, late joiners and invariants`.

---

### Task 4: Undo history and saving

**Files:** Create `src/game/history.ts`, `src/game/history.test.ts`, `src/game/persistence.ts`, `src/game/persistence.test.ts`, `src/test/fakes.ts`

**Interfaces:**
- Consumes: `GameState`, `Action`, `applyAction`, `assertInvariants`, `createGame` (Task 3).
- Produces (`history.ts`):
  - `interface History { past: GameState[]; present: GameState }`
  - `startHistory(s: GameState): History`
  - `record(h: History, a: Action): History`: if `applyAction` throws, the error passes through and nothing is recorded.
  - `undo(h: History): History`: returns `h` itself when `past` is empty.
  - `canUndo(h: History): boolean`
- Produces (`persistence.ts`):
  - keys `GAME_KEY`, `SETUP_KEY`, `MUTED_KEY` (Global Constraints) and `SAVE_VERSION = 1`
  - `type LoadResult = { status: 'none' } | { status: 'ok'; history: History } | { status: 'invalid' }`
  - `interface SetupDraft { title: string; players: string[] }`
  - `getStorage(): Storage | null`: `null` if touching `window.localStorage` throws.
  - `saveGame(s: Storage | null, h: History): boolean`: returns false instead of throwing.
  - `loadGame(s: Storage | null): LoadResult`: returns `invalid` when the JSON can't be parsed, the version is wrong, the shape is wrong (structural check of every field and every phase variant), or `assertInvariants` fails on any state.
  - `clearGame(s: Storage | null): void`
  - `saveSetup(s, d: SetupDraft): boolean`
  - `loadSetup(s): SetupDraft | null`: `null` when missing or bad.
  - `saveMuted(s, muted: boolean): void`
  - `loadMuted(s): boolean`: default `false`.
- Produces (`src/test/fakes.ts`):
  - `memoryStorage(): Storage`: a Map-backed `Storage`.
  - `failingStorage(): Storage`: `setItem` throws `QuotaExceededError` and `getItem` returns null.

- [ ] **Step 1: Write the failing tests:**

```ts
// history.test.ts
import { describe, it, expect } from 'vitest';
import { startHistory, record, undo, canUndo } from './history';
import { createGame } from './engine';
import { GameRuleError } from './types';

const h0 = startHistory(createGame('t', ['Ana', 'Ben', 'Carla']));
describe('history', () => {
  it('records actions and undoes them one at a time back to the start', () => {
    const h2 = record(record(h0, { type: 'nameLanded', name: 'Ana' }), { type: 'giftLanded', gift: 1 });
    expect(canUndo(h2)).toBe(true);
    expect(undo(h2).present.phase).toEqual({ kind: 'pickGift', player: 'Ana' });
    expect(undo(undo(h2)).present).toEqual(h0.present);
    expect(canUndo(undo(undo(h2)))).toBe(false);
  });
  it('undo at the start is a no-op', () => expect(undo(h0)).toBe(h0));
  it('a rejected action records nothing', () =>
    expect(() => record(h0, { type: 'giftLanded', gift: 1 })).toThrow(GameRuleError));
  it('undoing a steal puts the stealer back and returns the gift to the victim', () => {
    let h = record(record(h0, { type: 'nameLanded', name: 'Ana' }), { type: 'giftLanded', gift: 1 });
    const before = h.present;
    h = undo(record(h, { type: 'steal', stealers: ['Ben'] }));
    expect(h.present).toEqual(before);
  });
});
```

```ts
// persistence.test.ts
import { describe, it, expect, afterEach } from 'vitest';
import { saveGame, loadGame, clearGame, saveSetup, loadSetup, saveMuted, loadMuted, getStorage, GAME_KEY } from './persistence';
import { startHistory, record } from './history';
import { createGame } from './engine';
import type { Action } from './types';
import { memoryStorage, failingStorage } from '../test/fakes';

const P4 = ['Ana', 'Ben', 'Carla', 'Dan'];
const run = (...a: Action[]) => a.reduce(record, startHistory(createGame('Party', P4)));
const phases = {
  stealWindow: run({ type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 1 }),
  stealOff: run({ type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 1 }, { type: 'steal', stealers: ['Ben', 'Dan'] }),
  afterSteal: run({ type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 1 }, { type: 'steal', stealers: ['Ben'] }),
};

describe('persistence', () => {
  it.each(Object.entries(phases))('round-trips a game in %s', (_, h) => {
    const s = memoryStorage();
    expect(saveGame(s, h)).toBe(true);
    expect(loadGame(s)).toEqual({ status: 'ok', history: h });
  });
  it('round-trips a finished game', () => {
    const s = memoryStorage();
    const h = run({ type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 1 }, { type: 'noSteal' },
      { type: 'nameLanded', name: 'Ben' }, { type: 'giftLanded', gift: 2 }, { type: 'noSteal' },
      { type: 'nameLanded', name: 'Carla' }, { type: 'giftLanded', gift: 3 }, { type: 'noSteal' },
      { type: 'nameLanded', name: 'Dan' }, { type: 'giftLanded', gift: 4 }, { type: 'noSteal' });
    saveGame(s, h);
    expect(loadGame(s)).toEqual({ status: 'ok', history: h });
  });
  it('reports none when nothing is saved, and after clearing', () => {
    const s = memoryStorage();
    expect(loadGame(s)).toEqual({ status: 'none' });
    saveGame(s, phases.stealOff); clearGame(s);
    expect(loadGame(s)).toEqual({ status: 'none' });
  });
  it.each([
    ['bad JSON', '{oops'],
    ['wrong version', JSON.stringify({ version: 99, history: phases.stealOff })],
    ['wrong shape', JSON.stringify({ version: 1, history: { past: [], present: { title: 1 } } })],
    ['rule-breaking state', JSON.stringify({ version: 1, history: { past: [], present: { ...phases.stealOff.present, giftWheel: [] } } })],
  ])('reports invalid for %s', (_, raw) => {
    const s = memoryStorage(); s.setItem(GAME_KEY, raw);
    expect(loadGame(s)).toEqual({ status: 'invalid' });
  });
  it('never throws when storage is full or missing', () => {
    expect(saveGame(failingStorage(), phases.stealOff)).toBe(false);
    expect(saveGame(null, phases.stealOff)).toBe(false);
    expect(loadGame(null)).toEqual({ status: 'none' });
  });
  it('round-trips the setup draft and mute setting; bad drafts load as null', () => {
    const s = memoryStorage();
    saveSetup(s, { title: 'Party', players: ['Ana', 'Ben'] });
    expect(loadSetup(s)).toEqual({ title: 'Party', players: ['Ana', 'Ben'] });
    s.setItem('gift-exchange:setup', '{"title":3}');
    expect(loadSetup(s)).toBeNull();
    expect(loadMuted(s)).toBe(false); saveMuted(s, true); expect(loadMuted(s)).toBe(true);
  });
  describe('getStorage', () => {
    const real = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
    afterEach(() => Object.defineProperty(window, 'localStorage', real));
    it('returns null when the browser blocks storage', () => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
      expect(getStorage()).toBeNull();
    });
  });
});
```

- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/game/history.test.ts src/game/persistence.test.ts`. Expected: FAIL (modules not found).
- [ ] **Step 3: Implement `src/test/fakes.ts`, `src/game/history.ts` and `src/game/persistence.ts`** with the interfaces above. `loadGame` catches every error and returns `invalid`; it never throws.
- [ ] **Step 4: Run and confirm they pass.** Same command. Expected: all pass.
- [ ] **Step 5: Commit** with message `feat(game): undo history and localStorage persistence`.

---

### Task 5: Randomness, wheel geometry and spin maths

**Files:** Create `src/game/random.ts`, `src/game/random.test.ts`, `src/wheel/geometry.ts`, `src/wheel/geometry.test.ts`, `src/wheel/spin.ts`, `src/wheel/spin.test.ts`. Modify `src/test/fakes.ts`.

**Interfaces:**
- Produces (`random.ts`):
  - `type RandomIndex = (n: number) => number`
  - `randomIndex: RandomIndex`: uniform over `0..n-1` using `crypto.getRandomValues(new Uint32Array(1))` with rejection sampling (no modulo bias). Throws `RangeError` unless `n` is an integer ≥ 1.
- Produces (`fakes.ts`): `sequence(...indexes: number[]): RandomIndex`. It returns the values in order and throws `'sequence exhausted'` when they run out.
- Produces (`geometry.ts`). Conventions: slice `i` covers wheel angles `[i·s, (i+1)·s)` with `s = 360/n`, measured clockwise from 12 o'clock. The wheel turns clockwise by `rotation` degrees. The pointer at 12 o'clock reads wheel angle `mod(-rotation, 360)`.
  - `WHEEL_RADIUS = 500`
  - `interface SliceColor { fill: string; text: string }`
  - `SLICE_COLORS` (Global Constraints order)
  - `STEAL_OFF_COLORS = [{#e63946,#ffffff},{#fff4e0,#b0122a},{#1d1d1f,#ffd84d},{#f4c430,#4a2a00}]`
  - `sliceColorIndexes(n: number, paletteSize: number): number[]`: `i % k`, except the last slice uses index 1 when it would otherwise match slice 0.
  - `indexAtPointer(rotation: number, n: number): number`
  - `targetRotation(current: number, index: number, n: number, opts: { turns: number; offset: number }): number`: `offset` is the landing point within the slice, in `[0,1)`. The formula:

```ts
const a = (index + opts.offset) * (360 / n);
return current - mod(current, 360) + 360 * opts.turns + mod(-a, 360);
```

  - `labelFontSize(label: string, n: number): number`. In SVG units, where R is 500:

```ts
const arcLimit = n === 1 ? 140 : ((2 * Math.PI * 0.7 * WHEEL_RADIUS) / n) * 0.5;
const lengthLimit = WHEEL_RADIUS / Math.max(label.length, 3);
return Math.max(14, Math.min(140, arcLimit, lengthLimit));
```

  - `slicePath(i: number, n: number): string`: `M 0 0 L x1 y1 A 500 500 0 <large> 1 x2 y2 Z`, where `point(θ) = (R·sinθ, −R·cosθ)` and coordinates are rounded to 3 decimals (`-0` prints as `0`). When `n === 1` it returns a full circle, `M 0 -500 A 500 500 0 1 1 0 500 A 500 500 0 1 1 0 -500 Z`.
- Produces (`spin.ts`):
  - `SPIN_DURATION_MS = 5500`, `SPIN_TURNS = 6`
  - `easeOutQuart(t) = 1 - (1 - t) ** 4`
  - `rotationAt(from, to, elapsed, duration): number`: eased and clamped.
  - `animateSpin(o: { from: number; to: number; durationMs: number; onFrame(deg: number): void; onDone(): void; raf?: (cb: FrameRequestCallback) => number; caf?: (id: number) => void; now?: () => number }): () => void`. When `durationMs <= 0` it calls `onFrame(to)` and then `onDone()` synchronously. It returns a cancel function, and after cancelling there are no more callbacks.

- [ ] **Step 1: Write the failing tests:**

```ts
// random.test.ts
import { describe, it, expect, vi } from 'vitest';
import { randomIndex } from './random';
describe('randomIndex', () => {
  it('stays in range', () => { for (const n of [1, 2, 7, 25, 60]) for (let i = 0; i < 1000; i++) { const r = randomIndex(n); expect(Number.isInteger(r) && r >= 0 && r < n).toBe(true); } });
  it('rejects bad sizes', () => { expect(() => randomIndex(0)).toThrow(RangeError); expect(() => randomIndex(2.5)).toThrow(RangeError); });
  it('is roughly uniform', () => { const c = Array(6).fill(0); for (let i = 0; i < 60000; i++) c[randomIndex(6)]++; c.forEach((x) => expect(Math.abs(x - 10000)).toBeLessThan(1000)); });
  it('uses the crypto generator', () => { const spy = vi.spyOn(crypto, 'getRandomValues'); randomIndex(5); expect(spy).toHaveBeenCalled(); spy.mockRestore(); });
});
```

```ts
// geometry.test.ts
import { describe, it, expect } from 'vitest';
import { sliceColorIndexes, indexAtPointer, targetRotation, labelFontSize, slicePath } from './geometry';
describe('geometry', () => {
  it('cycles colours', () => expect(sliceColorIndexes(7, 5)).toEqual([0, 1, 2, 3, 4, 0, 1]));
  it('never repeats a colour next door, including last→first', () => {
    for (let n = 2; n <= 80; n++) { const c = sliceColorIndexes(n, 5); c.forEach((x, i) => expect(x).not.toBe(c[(i + 1) % n])); }
  });
  it('one slice is colour 0', () => expect(sliceColorIndexes(1, 5)).toEqual([0]));
  it('reads the slice under the pointer', () => {
    expect(indexAtPointer(-1, 4)).toBe(0);
    expect(indexAtPointer(1, 4)).toBe(3);
    expect(indexAtPointer(-91, 4)).toBe(1);
  });
  it('lands exactly on the requested slice after at least 5 full turns', () => {
    for (const n of [1, 2, 3, 25, 60]) for (let i = 0; i < n; i++) for (const offset of [0.2, 0.5, 0.8]) for (const cur of [0, 123.4, 3605]) {
      const r = targetRotation(cur, i, n, { turns: 6, offset });
      expect(indexAtPointer(r, n)).toBe(i);
      expect(r - cur).toBeGreaterThanOrEqual(360 * 5);
    }
  });
  it('sizes labels for 25 players and shrinks for crowds and long names', () => {
    expect(labelFontSize('Jasmine', 25)).toBeCloseTo(43.98, 1);
    expect(labelFontSize('Ana', 60)).toBeLessThan(labelFontSize('Ana', 25));
    expect(labelFontSize('Maximiliana Rosa', 10)).toBeLessThan(labelFontSize('Ana', 10));
    for (let n = 1; n <= 80; n++) for (const l of ['A', 'Ana', 'x'.repeat(24)]) { const f = labelFontSize(l, n); expect(f).toBeGreaterThanOrEqual(14); expect(f).toBeLessThanOrEqual(140); }
  });
  it('draws slice paths', () => {
    expect(slicePath(0, 4)).toBe('M 0 0 L 0 -500 A 500 500 0 0 1 500 0 Z');
    expect(slicePath(0, 1)).toBe('M 0 -500 A 500 500 0 1 1 0 500 A 500 500 0 1 1 0 -500 Z');
  });
});
```

```ts
// spin.test.ts
import { describe, it, expect, vi } from 'vitest';
import { easeOutQuart, rotationAt, animateSpin } from './spin';
describe('spin', () => {
  it('eases from 0 to 1 without going backwards', () => {
    expect(easeOutQuart(0)).toBe(0); expect(easeOutQuart(1)).toBe(1);
    for (let t = 0; t < 1; t += 0.01) expect(easeOutQuart(t + 0.01)).toBeGreaterThanOrEqual(easeOutQuart(t));
  });
  it('interpolates, front-loads the motion, and clamps', () => {
    expect(rotationAt(0, 1000, 0, 5500)).toBe(0);
    expect(rotationAt(0, 1000, 2750, 5500)).toBeGreaterThan(900);
    expect(rotationAt(0, 1000, 9999, 5500)).toBe(1000);
  });
  it('finishes synchronously with zero duration', () => {
    const onFrame = vi.fn(), onDone = vi.fn();
    animateSpin({ from: 0, to: 720, durationMs: 0, onFrame, onDone });
    expect(onFrame).toHaveBeenLastCalledWith(720); expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('drives frames to the end, and stops when cancelled', () => {
    let t = 0; const queue: FrameRequestCallback[] = [];
    const raf = (cb: FrameRequestCallback) => queue.push(cb);
    const flush = () => { t += 100; queue.splice(0).forEach((cb) => cb(t)); };
    const onDone = vi.fn(), frames: number[] = [];
    animateSpin({ from: 0, to: 360, durationMs: 1000, onFrame: (d) => frames.push(d), onDone, raf, caf: () => {}, now: () => t });
    for (let i = 0; i < 12; i++) flush();
    expect(frames.at(-1)).toBe(360); expect(onDone).toHaveBeenCalledTimes(1);
    const onDone2 = vi.fn();
    const cancel = animateSpin({ from: 0, to: 360, durationMs: 1000, onFrame: () => {}, onDone: onDone2, raf, caf: () => {}, now: () => t });
    flush(); cancel(); for (let i = 0; i < 12; i++) flush();
    expect(onDone2).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run and confirm they fail.** `npx vitest run src/game/random.test.ts src/wheel`. Expected: FAIL (modules not found).
- [ ] **Step 3: Implement `random.ts`, `geometry.ts`, `spin.ts`**, and add `sequence` to `src/test/fakes.ts`.
- [ ] **Step 4: Run and confirm they pass.** Same command. Expected: all pass.
- [ ] **Step 5: Commit** with message `feat(wheel): fair random picks, slice geometry and spin easing`.

---

### Task 6: Wheel component

**Files:** Create `src/wheel/Wheel.tsx`, `src/wheel/Wheel.css`, `src/wheel/Wheel.test.tsx`

**Interfaces:**
- Consumes: geometry and spin (Task 5).
- Produces:

```ts
export type WheelVariant = 'names' | 'gifts' | 'stealOff';
export interface SpinRequest { id: number; index: number; durationMs: number }
export interface WheelProps {
  labels: string[];
  variant: WheelVariant;
  lit: boolean;              // full colour + blinking bulbs; false = dimmed
  highlightIndex?: number;   // won slice: white fill, red text, label ×1.25
  spin?: SpinRequest | null; // a new id starts one spin to labels[index]
  onLanded?: (index: number) => void;
  onTick?: () => void;       // once per frame in which the slice under the pointer changes
  className?: string;
}
export function Wheel(props: WheelProps): JSX.Element
```

- Rendering (SVG, `viewBox="-560 -600 1120 1160"`):
  - **Rotating group** (contains slices and labels): one `<g data-slice data-highlight>` per label, each with a `slicePath` and a `<text data-testid="wheel-label">`. The text has `x = 455`, `text-anchor="end"`, `dominant-baseline="central"`, `rotate((i+0.5)·s − 90)`, and font size from `labelFontSize`.
  - **Fixed parts:**
    - a gold ring band from r 500 to 548 (silver for `stealOff`);
    - 28 bulbs (r 11) at radius 524, alternating red and white for `stealOff`;
    - a pointer triangle `(-42,-590) (42,-590) (0,-478)`;
    - a hub circle (r 95, gold stroke 14) showing a star for names, a gift box for gifts, or "!" in Bungee for `stealOff`. All three are SVG shapes, not emoji.
  - The root `<svg>` has `data-wheel={variant}` and `data-lit`.
  - Bulbs blink through CSS (`@keyframes` 1.1 s, alternate bulbs offset by 0.55 s). When `data-lit="false"`, the wheel is shown at `saturate(.3) brightness(.5)` and the bulbs stop.
- Spin behaviour:
  - Keep the rotation in a ref.
  - When `spin.id` changes, compute `targetRotation(cur, index, n, { turns: SPIN_TURNS, offset: 0.2 + Math.random() * 0.6 })` and run `animateSpin`.
  - In `onFrame`, set the group's `transform` attribute through a ref (no React state per frame) and call `onTick` when `indexAtPointer` changes.
  - When the spin ends, call `onLanded(index)` exactly once per id.
  - Cancel the animation on unmount.

- [ ] **Step 1: Write the failing tests:**

```tsx
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Wheel } from './Wheel';
const labelsOf = () => screen.getAllByTestId('wheel-label').map((e) => e.textContent);
describe('Wheel', () => {
  it('draws one labelled slice per item, in order', () => {
    render(<Wheel labels={['Ana', 'Ben', 'Carla']} variant="names" lit />);
    expect(labelsOf()).toEqual(['Ana', 'Ben', 'Carla']);
  });
  it('marks dimmed and highlighted states', () => {
    const { container } = render(<Wheel labels={['1', '2', '3']} variant="gifts" lit={false} highlightIndex={1} />);
    expect(container.querySelector('[data-wheel="gifts"]')).toHaveAttribute('data-lit', 'false');
    expect(screen.getByText('2').closest('[data-slice]')).toHaveAttribute('data-highlight', 'true');
  });
  it('renders a single item', () => { render(<Wheel labels={['Ana']} variant="names" lit />); expect(labelsOf()).toEqual(['Ana']); });
  it('spins to the requested slice and reports it once per request', () => {
    const onLanded = vi.fn(), onTick = vi.fn();
    const { rerender } = render(<Wheel labels={['A', 'B', 'C']} variant="names" lit onLanded={onLanded} onTick={onTick} />);
    const spin = { id: 1, index: 2, durationMs: 0 };
    rerender(<Wheel labels={['A', 'B', 'C']} variant="names" lit spin={spin} onLanded={onLanded} onTick={onTick} />);
    rerender(<Wheel labels={['A', 'B', 'C']} variant="names" lit spin={{ ...spin }} onLanded={onLanded} onTick={onTick} />);
    expect(onLanded).toHaveBeenCalledTimes(1); expect(onLanded).toHaveBeenCalledWith(2);
    expect(onTick).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/wheel/Wheel.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement `Wheel.tsx` and `Wheel.css`** as described above.
- [ ] **Step 4: Run and confirm it passes.** Same command. Expected: 4 passed.
- [ ] **Step 5: Commit** with message `feat(wheel): SVG game-show wheel with spin animation`.

---

### Task 7: Sound effects and confetti

**Files:** Create `src/sound/sound.ts`, `src/sound/sound.test.ts`, `src/effects/confetti.ts`. Modify `src/test/fakes.ts`.

**Interfaces:**
- Produces (`sound.ts`):
  - `interface SoundEngine { unlock(): void; setMuted(m: boolean): void; readonly muted: boolean; tick(): void; land(): void; stolen(): void; celebrate(): void }`
  - `type AudioContextLike = Pick<AudioContext, 'currentTime' | 'destination' | 'state' | 'resume' | 'createOscillator' | 'createGain'>`
  - `createSoundEngine(opts?: { createContext?: () => AudioContextLike | null; now?: () => number }): SoundEngine`. The default `createContext` makes a `new AudioContext()` when one exists, otherwise returns `null`. The context is created lazily, on the first `unlock()` or the first effect.
- Sound values (each is an oscillator through a gain envelope):

  | Effect | Sound |
  |---|---|
  | `tick` | square 1800 Hz, 30 ms. Calls less than 30 ms after the previous tick are ignored. |
  | `land` | triangle arpeggio 523.25 / 659.25 / 783.99 / 1046.5 Hz, 120 ms each |
  | `stolen` | sawtooth siren 600↔1200 Hz, two sweeps over 1.2 s, then a square sting 220→110 Hz over 0.4 s |
  | `celebrate` | the `land` arpeggio twice, then a 1046.5/1318.5 Hz trill for 0.6 s |

- While muted, nothing is created at all. With no context, nothing happens and nothing throws.
- Produces (`fakes.ts`): `silentSound(): SoundEngine`, a stub with `vi.fn()` methods and `muted: false`.
- Produces (`confetti.ts`): `burst(kind: 'gift' | 'finale'): void`. Calls `canvas-confetti` with colours `['#ffd84d', '#e63946', '#1d9a6c', '#ffffff']`. `'gift'` is one burst of about 120 particles from the centre; `'finale'` is three bursts over 1.5 s from the left, centre and right.

- [ ] **Step 1: Write the failing tests:**

```ts
import { describe, it, expect, vi } from 'vitest';
import { createSoundEngine, type AudioContextLike } from './sound';
function fakeContext() {
  const param = () => ({ setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const made = { osc: 0 };
  const ctx = {
    currentTime: 0, state: 'suspended', destination: {}, resume: vi.fn(async () => {}),
    createOscillator: () => { made.osc++; return { type: 'sine', frequency: param(), connect: vi.fn((n) => n), start: vi.fn(), stop: vi.fn() }; },
    createGain: () => ({ gain: param(), connect: vi.fn((n) => n) }),
  } as unknown as AudioContextLike;
  return { ctx, made };
}
describe('sound', () => {
  it('makes no sound while muted', () => {
    const { ctx, made } = fakeContext(); const s = createSoundEngine({ createContext: () => ctx });
    s.setMuted(true); s.tick(); s.land(); s.stolen(); s.celebrate();
    expect(made.osc).toBe(0); expect(s.muted).toBe(true);
  });
  it('plays every effect when unmuted', () => {
    for (const fx of ['tick', 'land', 'stolen', 'celebrate'] as const) {
      const { ctx, made } = fakeContext(); createSoundEngine({ createContext: () => ctx })[fx]();
      expect(made.osc).toBeGreaterThan(0);
    }
  });
  it('throttles ticks closer than 30 ms', () => {
    let t = 0; const { ctx, made } = fakeContext(); const s = createSoundEngine({ createContext: () => ctx, now: () => t });
    s.tick(); t = 10; s.tick(); expect(made.osc).toBe(1); t = 40; s.tick(); expect(made.osc).toBe(2);
  });
  it('unlock resumes a suspended context', () => {
    const { ctx } = fakeContext(); createSoundEngine({ createContext: () => ctx }).unlock();
    expect(ctx.resume).toHaveBeenCalled();
  });
  it('is silent, not broken, without browser audio', () => {
    const s = createSoundEngine({ createContext: () => null });
    expect(() => { s.unlock(); s.tick(); s.land(); s.stolen(); s.celebrate(); }).not.toThrow();
  });
});
```

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/sound`. Expected: FAIL.
- [ ] **Step 3: Implement `sound.ts`, `confetti.ts`** and `silentSound` in the fakes.
- [ ] **Step 4: Run and confirm it passes.** Expected: 5 passed.
- [ ] **Step 5: Commit** with message `feat(sound): synthesized game-show effects with mute, plus confetti`.

---

### Task 8: Theme, confirm dialog and start screen

**Files:** Create `src/styles/theme.css`, `src/ui/ConfirmDialog.tsx`, `src/screens/start/StartScreen.tsx`, `src/screens/start/StartScreen.css`, `src/screens/start/StartScreen.test.tsx`. Modify `src/main.tsx` to import `@fontsource/bungee/400.css`, the Montserrat `600/700/800` CSS and `./styles/theme.css`.

**Interfaces:**
- Consumes: `SAMPLE_NAMES`, `checkNewName`, `parseNameList`, `addNames` (Task 2); `DEFAULT_TITLE`, `MAX_TITLE_LENGTH` (Task 3); `SetupDraft` (Task 4).
- Produces:
  - `ConfirmDialog(p: { title: string; body: string; confirmLabel: string; cancelLabel?: string /* 'CANCEL' */; onConfirm(): void; onCancel(): void })`: a `role="dialog"` with an `aria-label` equal to the title.
  - `StartScreen(p: { initialTitle: string; initialPlayers: string[]; canResume: boolean; notice?: string | null; onDraftChange(d: SetupDraft): void; onStart(title: string, players: string[]): void; onResume(): void })`
- Theme (`theme.css`):
  - colour tokens from the mockups: gold `#ffd84d`, cream `#fff4dc`, red `#c5102a`, pale `#ffe9b0`, velvet gradient `#a3182b → #5e0b17 → #1c0307`;
  - `.stage` (fixed, full viewport, `container-type: size`, velvet background, spotlight beams, floor shade);
  - `.canvas` (the 16:9 virtual canvas with `--u`, see Global Constraints);
  - `.btn-red` and `.btn-ghost` (exactly as in the mockups);
  - Bungee and Montserrat font stacks.
- StartScreen layout and look: port `start-screen.html` (TV figure and phone figure). The phone layout applies under the phone media query and scrolls vertically.
- Exact copy:

  | Element | Text |
  |---|---|
  | kicker | `Set up your game` |
  | title input | `aria-label="Game title"`, `maxLength=40`, placeholder `Gift Exchange` |
  | hint | `Tap the title to rename it` |
  | players heading | `PLAYERS` plus `{n} players` |
  | add input | `aria-label="Add a player"`, placeholder `Type a name and press Enter, or paste a whole list` |
  | chip remove button | `aria-label="Remove {name}"` |
  | clear-all button | `Clear all`, confirmed by a dialog titled `Remove all players?` with body `You can paste a new list after.` and confirm `REMOVE ALL` |
  | paste result | `Added {a}.` followed, when anything was skipped, by ` Skipped {s} (already in or too long): {names joined by ", "}.` |
  | gifts card | `GIFTS`, `1–{n}` (en dash), `ONE PER PLAYER`, `Write these numbers on the gifts before you start.` |
  | start button | `START GAME`, disabled under 2 players, with helper text `Add at least 2 players` |
  | resume link | `Resume the game in progress`, only when `canResume` |
  | `notice` | shown as a banner above the cards |
  | replace-game confirm | title `Start a new game?`, body `The game in progress will be lost.`, confirm `START NEW GAME` |

- `onStart` receives the trimmed title (blank becomes `DEFAULT_TITLE`) and the players. `onDraftChange` fires with `{title, players}` after every change.

- [ ] **Step 1: Write the failing tests** with `userEvent.setup()` and `const onStart = vi.fn()`. Render with `initialTitle="Gift Exchange"` and `initialPlayers={[...SAMPLE_NAMES]}`.

  | Test | Assertion |
  |---|---|
  | `shows the default title and 25 sample players` | the input has value `Gift Exchange`; `25 players`; `1–25` |
  | `adds a typed name on Enter and clears the box` | type `Zoe{Enter}`; the `Remove Zoe` button exists; the input is empty; `1–26` |
  | `explains a rejected name` | type `ana{Enter}`; `Ana is already in, so add a last initial.` is visible |
  | `pastes a messy list` | `Clear all`, then confirm `REMOVE ALL`. Click the add input and `user.paste('Zoe\r\n\r\n  Yuri \nzoe\n' + 'Q'.repeat(30))`. Chips are `Zoe`, `Yuri`; the text `` `Added 2. Skipped 2 (already in or too long): zoe, ${'Q'.repeat(30)}.` `` is shown |
  | `removes a player with ×` | click `Remove Ana`; `24 players` |
  | `disables START GAME under 2 players` | clear all, add `Ana`; the button is disabled and `Add at least 2 players` shows |
  | `starts with the edited title and players` | clear the title, type `Office Party`, click `START GAME`; `onStart` was called with `('Office Party', SAMPLE_NAMES)` |
  | `blank title falls back to the default` | clear the title, click `START GAME`; `onStart` was called with `('Gift Exchange', …)` |
  | `asks before replacing a saved game` | `canResume`; `START GAME` opens the dialog `Start a new game?`; `START NEW GAME` calls `onStart` |
  | `resume link only with a saved game` | absent by default; with `canResume`, clicking it calls `onResume` |
  | `reports drafts` | after typing `Zoe{Enter}`, `onDraftChange` was last called with `{ title: 'Gift Exchange', players: [...SAMPLE_NAMES, 'Zoe'] }` |
  | `shows a notice` | `notice="Heads up"` is rendered |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/screens/start`. Expected: FAIL.
- [ ] **Step 3: Implement** `theme.css`, `ConfirmDialog.tsx`, `StartScreen.tsx` and `StartScreen.css` as specified. The paste handler only takes over when the pasted text contains a line break; plain pastes type normally.
- [ ] **Step 4: Run and confirm it passes.** Expected: 12 passed.
- [ ] **Step 5: Commit** with message `feat(ui): game-show theme, confirm dialog and start screen`.

---

### Task 9: Steal pieces: picker, steal-off and STOLEN! overlay

**Files:** Create `src/screens/steal/StealPicker.tsx`, `StealOff.tsx`, `StolenOverlay.tsx`, `steal.css`, `steal.test.tsx`

**Interfaces:**
- Consumes: `Wheel`, `SpinRequest` (Task 6); `RandomIndex` (Task 5); `SoundEngine` (Task 7).
- Produces:
  - `StealPicker(p: { gift: number; eligible: string[]; onConfirm(stealers: string[]): void; onCancel(): void })`
  - `StealOff(p: { gift: number; contenders: string[]; random: RandomIndex; spinDurationMs: number; sound: SoundEngine; onLanded(winner: string): void })`: owns its spin. A second SPIN! tap while the wheel is turning is ignored.
  - `StolenOverlay(p: { stealer: string; victim: string; gift: number; onSpinAgain(): void })`
- Look: port frames 2–4 of `steal-flow.html` (TV), plus the two phone figures (the picker as a bottom sheet; the steal-off full screen). Bungee is all-caps, so names are shown upper-cased.
- Exact copy:

  | Piece | Text |
  |---|---|
  | **Picker** | title `WHO'S STEALING GIFT #{g}?`; sub `Tap everyone who shouted. Only people who haven't had a turn yet are listed.`; search `aria-label="Find a name"`, placeholder `Type to find a name…`, filters the list case-insensitively; name chips are `aria-pressed` toggles; count `{k} shouted`; `CANCEL` |
  | **Picker confirm** | 0 selected: `TAP WHO SHOUTED` (disabled); 1 selected: `{NAME} STEALS #{g}!`; 2 or more: `STEAL-OFF! ({k})` |
  | **Steal-off** | kicker `Who gets gift #{g}?`; headline `STEAL-OFF!`; side heading `IN THE STEAL-OFF`; note `Losers stay on the names wheel and can steal again later.`; button `SPIN!` |
  | **Overlay** | stamp `STOLEN!`; line `{STEALER} takes gift #{g} from {VICTIM}`; button `{VICTIM}, SPIN AGAIN!` |

- The steal-off wheel uses `variant="stealOff"`. SPIN! calls `sound.unlock()`, ticks go to `sound.tick()`, and landing calls `onLanded(contenders[index])`. It plays no landing fanfare, because the parent plays the steal siren.

- [ ] **Step 1: Write the failing tests:**

  | Test | Assertion |
  |---|---|
  | `picker lists only eligible names and filters by search` | `eligible=['Ben','Carla','Dan']`; type `ca` in `Find a name`; only `Carla` is visible |
  | `picker confirm label follows the selection` | none: `TAP WHO SHOUTED` is disabled; select Ben: `BEN STEALS #14!`; also Dan: `STEAL-OFF! (2)`; click it: `onConfirm(['Ben','Dan'])` |
  | `picker cancel` | `CANCEL` calls `onCancel` |
  | `steal-off spins to the random contender` | `random=sequence(1)`, `spinDurationMs=0`, contenders `['Ella','Kyle','Sofia']`; `SPIN!` calls `onLanded('Kyle')` exactly once and `sound.land` is not called |
  | `steal-off ignores a double tap mid-spin` | `spinDurationMs=200`, `random=sequence(0, 1)`; `user.dblClick(SPIN!)`; after `waitFor(onLanded)` plus a 400 ms wait, `onLanded` was called exactly once |
  | `overlay shows who stole what` | `STOLEN!`, `KYLE takes gift #14 from ANA`; `ANA, SPIN AGAIN!` calls `onSpinAgain` |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/screens/steal`. Expected: FAIL.
- [ ] **Step 3: Implement** the three components and `steal.css`.
- [ ] **Step 4: Run and confirm it passes.** Expected: 6 passed.
- [ ] **Step 5: Commit** with message `feat(ui): steal picker, steal-off wheel and STOLEN! overlay`.

---

### Task 10: Game screen (TV and phone)

**Files:** Create `src/screens/game/GameScreen.tsx`, `CornerControls.tsx`, `Claims.tsx`, `AddPlayerDialog.tsx`, `useLayout.ts`, `GameScreen.css`, `GameScreen.test.tsx`

**Interfaces:**
- Consumes: `GameState`, `Action` (Task 3); `eligibleStealers` (Task 3); `checkNewName` (Task 2); `Wheel` (Task 6); `SPIN_DURATION_MS` (Task 5); `RandomIndex`, `randomIndex` (Task 5); `SoundEngine`, `burst` (Task 7); `ConfirmDialog` (Task 8); the Task 9 components.
- Produces:
  - `useLayout(): 'tv' | 'phone'`: TV when `matchMedia('(orientation: landscape) and (min-width: 900px)')` matches; `'tv'` when `matchMedia` is missing; updates on change.
  - `GameScreen(p: { state: GameState; canUndo: boolean; muted: boolean; sound: SoundEngine; random?: RandomIndex; spinDurationMs?: number; onAction(a: Action): void; onUndo(): void; onToggleMute(): void; onRestart(): void })`
- Spin orchestration:
  - Local state `spin: { wheel: 'names' | 'gifts'; request: SpinRequest } | null`, guarded by a ref so a second tap mid-spin does nothing.
  - **SPIN!** (pickName): `index = random(namesWheel.length)`. **SPIN!** (pickGift): `random(giftWheel.length)`.
  - **On landing:**
    - names: `onAction({ type: 'nameLanded', name: namesWheel[i] })`;
    - gifts: `onAction({ type: 'giftLanded', gift: giftWheel[i] })` and `burst('gift')`;
    - both: `sound.land()`.
  - Call `sound.unlock()` on every SPIN! tap and `sound.tick()` from `onTick`.
- What each phase shows:

  | Phase | Lit wheel | Banner (kicker, then headline) | Centre |
  |---|---|---|---|
  | `pickName` | names | `PICK A NAME`, `WHO'S NEXT?` | `SPIN!` |
  | `pickGift` | gifts | `PICK A GIFT`, `{PLAYER}` + `is up! Spin for a gift` (`spins again!` after a steal) | `SPIN!` |
  | `stealWindow` | gifts | `GIFT CLAIMED`, `{PLAYER}` + `gets gift #{g}!` | gift tag `#{g}`, pulsing `STEAL!` (only when `eligibleStealers` is non-empty), `NO STEAL ▸ NEXT NAME`, or `SEE RESULTS ▸` when the names wheel is empty |
  | `stealOff` | (StealOff over the dimmed, blurred stage) | from StealOff | from StealOff |

  - During `stealWindow` and `stealOff`, the gift wheel shows `sort([...giftWheel, g])` with `g` highlighted.
  - `STEAL!` opens the StealPicker with `eligible = eligibleStealers(state)`.
    - Confirm with one name: `sound.stolen()` then `onAction({type:'steal', stealers})`.
    - Confirm with two or more: `onAction` only.
  - On StealOff landing: `sound.stolen()` then `onAction({ type: 'stealOffLanded', winner })`.
  - `pickGift` with `stolen` set shows the StolenOverlay until its button starts the gift spin.
- TV layout (port `layout.html` B and `steal-flow.html` frame 1; all sizes in `--u`, wheel centres measured at the wheel circle):
  - names wheel: 30u across, centred at (22u, 30.5u);
  - gift wheel: 30u across, centred at (78u, 30.5u);
  - round SPIN! button: 12u, centred at (50u, 30.5u), with an arrow pointing at the lit wheel;
  - steal-window column: centred at x = 50u, from 16u down, 21u wide;
  - banner: 2.2u from the top;
  - captions `NAMES · {n} LEFT` and `GIFTS · {n} LEFT` at 49.4u;
  - ticker: 1.2u from the bottom;
  - game title: Bungee, 1.6u, top-left at (2.4u, 2u);
  - corner buttons: top-right.
- Phone layout (port the `layout.html` phone figure): only the lit wheel is shown (the gift wheel during `stealWindow`). The steal-window controls sit under the wheel in place of SPIN!. Claims go in a drawer, `Claimed so far ({n})`, that toggles open.
- `Claims`:
  - each entry reads `{player} #{gift}`, plus ` (stole from {victim})` when stolen;
  - the TV ticker is prefixed `Claimed:` and shows the latest 6, with `+{k} more · ` at the front when there are more;
  - the phone drawer lists every claim.
- `CornerControls`:
  - buttons with `aria-label`s `Undo`, `Mute sound` / `Unmute sound`, and `Menu`;
  - the menu holds `Add player` and `Restart game`;
  - Undo and Add player are disabled while a wheel is spinning; Undo is also disabled when `!canUndo`;
  - `Restart game` opens the ConfirmDialog: title `Restart the game?`, body `Everyone goes back on the wheels. The players list stays.`, confirm `RESTART`, then `onRestart()`.
- `AddPlayerDialog`:
  - `aria-label="Add player"`, name input `aria-label="Player name"`, `ADD` button;
  - shows the `checkNewName` reason inline when a name is rejected;
  - on success, calls `onAction({ type: 'addPlayer', name })` and shows the toast `{name} is in! Write #{state.nextGift} on their gift.`

- [ ] **Step 1: Write the failing tests.** Build the states with `createGame` and `applyAction`; use `random=sequence(...)`, `spinDurationMs={0}` unless stated, `onAction=vi.fn()`, and `sound=silentSound()`.

  | Test | Assertion |
  |---|---|
  | `pick-a-name shows WHO'S NEXT? with the names wheel lit` | `WHO'S NEXT?`; `[data-wheel="names"]` has `data-lit="true"` and `[data-wheel="gifts"]` has `"false"`; `NAMES · 3 LEFT`, `GIFTS · 3 LEFT` |
  | `spinning the names wheel reports the chosen name` | `sequence(1)`, click `SPIN!`; `onAction({type:'nameLanded', name:'Ben'})`; `sound.land` called |
  | `pick-a-gift spins the gift wheel` | state after Ben; `BEN` and `is up! Spin for a gift`; `sequence(2)`, click `SPIN!`; `onAction({type:'giftLanded', gift:3})` |
  | `ignores a second SPIN! while turning` | `spinDurationMs=200`, `dblClick` `SPIN!`. While turning: `Undo` is disabled (even with `canUndo`), and `Menu` → `Add player` is disabled. After a 400 ms wait, `onAction` was called once |
  | `steal window offers STEAL! and NO STEAL` | `#2`, `STEAL!`; `NO STEAL ▸ NEXT NAME` calls `onAction({type:'noSteal'})` |
  | `last gift: no STEAL!, SEE RESULTS instead` | a 2-player game at its final stealWindow: `STEAL!` is absent; `SEE RESULTS ▸` calls `noSteal` |
  | `STEAL! picks one stealer from those still on the wheel` | the picker lists `Ana`, `Carla` but not `Ben`; select Carla; `CARLA STEALS #2!` calls `onAction({type:'steal', stealers:['Carla']})` and `sound.stolen` |
  | `steal-off phase reports the winner` | the stealOff state shows `STEAL-OFF!`; `sequence(1)`, `SPIN!` calls `onAction({type:'stealOffLanded', winner: contenders[1]})` |
  | `after a steal the victim spins again from STOLEN!` | the overlay shows `STOLEN!`; `sequence(0)`, click `BEN, SPIN AGAIN!`; the overlay is gone and `onAction({type:'giftLanded', gift: giftWheel[0]})` is called |
  | `undo, mute and add player` | Undo is disabled when `canUndo=false`; with `true`, clicking calls `onUndo`; `Mute sound` calls `onToggleMute`; `Menu` → `Add player` → type `ana` → the reason is shown and `onAction` isn't called; type `Zoe` → `onAction({type:'addPlayer', name:'Zoe'})` and the text `Zoe is in! Write #4 on their gift.` |
  | `restart asks first` | `Menu` → `Restart game` → `RESTART` calls `onRestart` |
  | `ticker shows claims with steal notes` | an after-steal state shows `Carla #2 (stole from Ben)` |
  | `phone layout shows one wheel and a claims drawer` | stub `window.matchMedia` to `matches:false`; only one `[data-wheel]`; `Claimed so far (1)` |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/screens/game`. Expected: FAIL.
- [ ] **Step 3: Implement** the files listed above.
- [ ] **Step 4: Run and confirm it passes.** Expected: 13 passed.
- [ ] **Step 5: Commit** with message `feat(ui): game stage for TV and phone with steals, undo, mute and late joiners`.

---

### Task 11: End screen, App wiring and full-game tests

**Files:** Create `src/screens/end/EndScreen.tsx`, `EndScreen.css`, `src/ui/ErrorBoundary.tsx`. Modify `src/App.tsx` (replace the placeholder) and `src/App.test.tsx` (replace the smoke test).

**Interfaces:**
- Consumes: everything above.
- Produces:
  - `EndScreen(p: { state: GameState; sound: SoundEngine; onNewGame(): void })`
  - `ErrorBoundary`: a class component.
  - `App(p: { storage?: Storage | null; random?: RandomIndex; spinDurationMs?: number; sound?: SoundEngine })`. Defaults: `getStorage()`, `randomIndex`, `SPIN_DURATION_MS`, `createSoundEngine()`.
- App behaviour:
  - **On mount:**
    - load the game, the setup draft (fall back to `{ DEFAULT_TITLE, SAMPLE_NAMES }`) and the mute setting;
    - if the game is `invalid`: clear it and show the notice `We couldn't read the saved game, so we started fresh.`;
    - if storage is `null`: show `This browser can't save the game, so a refresh will lose progress.`;
    - always open on the start screen. `canResume` is true when a loaded game exists and isn't `over`.
  - **Start:** `startHistory(createGame(...))`, save it, `sound.unlock()`, show the game. **Resume:** use the loaded history, `sound.unlock()`, show the game.
  - **`act(a)`:** `record` then `saveGame`. If it throws, set a fatal error (nothing is saved, so the stored game is the last good one).
  - **Undo:** `undo` then save.
  - **Restart / New game:** `clearGame`, `saveSetup({ title, players })` from the current state, and go back to the start screen with those values.
  - **Mute:** toggle, `saveMuted`, `sound.setMuted`.
  - `document.title` follows the current title: the game's title, or the draft title on the start screen.
  - When the phase is `over`, show the EndScreen.
  - A fatal error, or a render crash caught by the ErrorBoundary, shows `Something went wrong` with the message and a `Back to start screen` button.
- EndScreen (style C; not mocked, so match the stage look):
  - kicker `That's a wrap!`, the game title in big Bungee, heading `WHO GOT WHAT`;
  - one row per claim, sorted by gift: `#{gift}`, `{player}`, plus `stole from {victim}`;
  - a `NEW GAME` button that opens a confirm (title `Start a new game?`, body `This clears the results. The players list stays.`, confirm `NEW GAME`);
  - on mount: `sound.celebrate()` and `burst('finale')`.

- [ ] **Step 1: Write the failing tests** in `src/App.test.tsx`.
  - Render `<App storage={s} random={sequence(...)} spinDurationMs={0} sound={silentSound()} />`, where `s = memoryStorage()` unless stated.
  - Start each test with `user.click(Clear all)`, then `REMOVE ALL`, then add the players named in the test.

  | Test | Assertion |
  |---|---|
  | `plays a full 3-player game with no steals to the end screen` | players Ana, Ben, Carla. Loop 3 times: `SPIN!`, `SPIN!`, then `NO STEAL ▸ NEXT NAME` (the last round shows `SEE RESULTS ▸`). The final screen shows `WHO GOT WHAT` with 3 rows, each player exactly once, gifts #1–#3 |
  | `a single steal sends the victim back to the gift wheel` | Ana gets #1, then `STEAL!` → Ben → `BEN STEALS #1!`; `BEN takes gift #1 from ANA`; `ANA, SPIN AGAIN!` lands a gift; the steal picker now lists no `Ben` |
  | `a steal-off between two shouters` | 4 players; Ana gets #1; STEAL! with Ben and Carla → `STEAL-OFF! (2)` → `SPIN!` lands on `CARLA`; the overlay reads `CARLA takes gift #1 from ANA`; Ben is still in the picker on the next steal window |
  | `resumes mid steal-off after a reload` | reach the steal-off, unmount, re-render App with the same storage; `Resume the game in progress` returns to the `STEAL-OFF!` banner with the same contenders listed |
  | `resumes the STOLEN! moment after a reload` | same, after a single steal; resume shows `STOLEN!` |
  | `undo after a steal restores it` | after `BEN STEALS #1!`, Undo brings back `GIFT CLAIMED` with `ANA` and `#1` |
  | `junk in storage: notice and a fresh start` | `s.setItem(GAME_KEY, '{oops')` before render; `We couldn't read the saved game, so we started fresh.`; no resume link |
  | `no storage at all: still playable` | `storage={null}`; the notice is shown; start a 2-player game and reach the end screen |
  | `a rule error shows Something went wrong, and the save survives` | `random` returns `99` on the first spin; `Something went wrong` is visible; `Back to start screen` shows `Resume the game in progress`, and clicking it returns to `WHO'S NEXT?` (the last good state was saved) |
  | `new game from the end screen keeps the players` | finish a 2-player game; `NEW GAME` → confirm; the start screen lists the same 2 players |

- [ ] **Step 2: Run and confirm it fails.** `npx vitest run src/App.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** `EndScreen`, `ErrorBoundary` and `App` as specified.
- [ ] **Step 4: Run the full suite and build.** `npm test` should be all green, and `npm run build` should exit 0.
- [ ] **Step 5: Commit** with message `feat: wire screens, saving and end screen; full-game tests`.

---

### Task 12: Check on real screen sizes

**Files:** none expected. If the QA below finds a bug, write a failing regression test in the owning task's test file, fix it, and commit.

**Interfaces:**
- Consumes: the built app (`npm run build`, `npm run preview`).
- Produces: a branch that's green and visually checked, ready to finish.

- [ ] **Step 1: Run the gates.** `npm test` should be all green; `npm run build` should exit 0.
- [ ] **Step 2: Visual QA in a browser** against `npm run preview` (Chrome automation if available, otherwise manual). Check at **1920×1080**:
  - `document.documentElement.scrollHeight <= innerHeight` (no scroll);
  - every `[data-testid=wheel-label]` measures at least 18 px tall with 25 players (`getBoundingClientRect`);
  - a full round including a steal and a steal-off matches the mockups.

  Repeat at **390×844** (phone): one wheel at a time, the drawer works, the bottom sheet works. Then **1280×720**, to confirm the layout scales down.
- [ ] **Step 3: Stop.** Report what was built, the test and build results, the QA findings, and any spec deviations. Don't push.

---

## After implementation (done in the planning session, not by the implementing agent)

1. **Finish the branch** with superpowers:finishing-a-development-branch:
   - verify the tests and the build;
   - push `feat/gift-exchange-app` and open a PR, or merge, as the user chooses.

   Pushes, PRs and merges need the user's go-ahead.
2. **Deploy to Railway** with the Railway MCP, once the code is on `main`:
   - `whoami`;
   - create the project `exchange-gift-app`;
   - create a service from GitHub repo `rjldg/exchange-gift-app`, branch `main`. Railpack runs `npm run build` and then `npm start`, and `serve` reads `$PORT`;
   - generate a domain.

   If Railway can't see the repo, the user grants the Railway GitHub app access.
3. **Verify the deploy:**
   - the deployment status is SUCCESS, and the logs show `serve` accepting connections;
   - `curl -s -o /dev/null -w "%{http_code}" https://<domain>` gives `200`;
   - the URL shows the start screen with the Bungee title, with fonts served from the app's own domain.

   Then report the URL. Every push to `main` redeploys.
