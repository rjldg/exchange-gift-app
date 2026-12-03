import { describe, it, expect } from 'vitest';
import { keepOrder, sequence } from '../test/fakes';
import { createGame, applyAction, assertInvariants, eligibleStealers } from './engine';
import { GameRuleError, type GameState, type Action } from './types';

const P3 = ['Ana', 'Ben', 'Carla'];
const play = (s: GameState, ...a: Action[]) => a.reduce(applyAction, s);
const landed = (players: string[], name: string, gift: number) =>
  play(createGame('t', players), { type: 'nameLanded', name }, { type: 'giftLanded', gift });

describe('createGame', () => {
  it('numbers gifts 1..N and puts everyone on the names wheel', () =>
    expect(createGame('Party', P3)).toEqual({
      title: 'Party',
      players: P3,
      namesWheel: P3,
      giftWheel: [1, 2, 3],
      claims: [],
      nextGift: 4,
      phase: { kind: 'pickName' },
    }));
  it('defaults a blank title and caps it at 40', () => {
    expect(createGame('  ', P3).title).toBe('Exchange Gift');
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
    const g = play(
      landed(P4, 'Ana', 1),
      { type: 'steal', stealers: ['Ben', 'Dan'] },
      { type: 'stealOffLanded', winner: 'Dan' },
    );
    expect(g.namesWheel).toEqual(['Ben', 'Carla']);
    expect(g.claims).toEqual([{ player: 'Dan', gift: 1, stoleFrom: 'Ana' }]);
  });
  it("the victim's next gift gets its own window; the stolen gift stays put", () => {
    const g = play(
      landed(P4, 'Ana', 1),
      { type: 'steal', stealers: ['Ben'] },
      { type: 'giftLanded', gift: 3 },
    );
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
    const g = play(
      createGame('t', ['Ana', 'Ben']),
      { type: 'nameLanded', name: 'Ana' },
      { type: 'giftLanded', gift: 2 },
      { type: 'noSteal' },
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 1 },
    );
    expect(eligibleStealers(g)).toEqual([]);
    expect(() => applyAction(g, { type: 'steal', stealers: ['Ana'] })).toThrow(GameRuleError);
    expect(applyAction(g, { type: 'noSteal' }).phase).toEqual({ kind: 'over' });
  });
  it('the last name stealing still lets the victim spin the last gift', () => {
    const g = play(
      landed(['Ana', 'Ben'], 'Ana', 1),
      { type: 'steal', stealers: ['Ben'] },
      { type: 'giftLanded', gift: 2 },
    );
    expect([g.namesWheel, g.giftWheel]).toEqual([[], []]);
    const over = applyAction(g, { type: 'noSteal' });
    expect(over.phase).toEqual({ kind: 'over' });
    expect(() => applyAction(over, { type: 'addPlayer', name: 'Zoe' })).toThrow(GameRuleError);
  });
});

describe('late joiners', () => {
  it('get a name slot and the next gift number', () => {
    const g = play(
      createGame('t', P3),
      { type: 'nameLanded', name: 'Ana' },
      { type: 'addPlayer', name: ' Zoe ' },
    );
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
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Picks any legal action: 3% chance of a late joiner (up to 5), steals 50% of the time with 1–3 random eligible names.
function randomLegalAction(g: GameState, rnd: () => number, lateName: () => string | null): Action {
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)];
  if (rnd() < 0.03) {
    const name = lateName();
    if (name) return { type: 'addPlayer', name };
  }
  switch (g.phase.kind) {
    case 'pickName': return { type: 'nameLanded', name: pick(g.namesWheel) };
    case 'pickGift': return { type: 'giftLanded', gift: pick(g.giftWheel) };
    case 'stealOff': return { type: 'stealOffLanded', winner: pick(g.phase.contenders) };
    case 'stealWindow': {
      const e = [...eligibleStealers(g)].sort(() => rnd() - 0.5);
      return e.length && rnd() < 0.5
        ? { type: 'steal', stealers: e.slice(0, 1 + Math.floor(rnd() * Math.min(3, e.length))) }
        : { type: 'noSteal' };
    }
    default: throw new Error('no actions after game over');
  }
}

describe('shuffled names wheel', () => {
  it('shuffles only the names wheel when asked', () => {
    expect(createGame('t', ['A', 'B', 'C', 'D'], keepOrder).namesWheel).toEqual(['A', 'B', 'C', 'D']);
    const g = createGame('t', ['A', 'B', 'C', 'D'], sequence(0, 0, 0));
    expect(g.namesWheel).toEqual(['B', 'C', 'D', 'A']);
    expect(g.players).toEqual(['A', 'B', 'C', 'D']);
    expect(g.giftWheel).toEqual([1, 2, 3, 4]);
  });

  it('keeps join order without a shuffle', () => {
    expect(createGame('t', ['A', 'B', 'C']).namesWheel).toEqual(['A', 'B', 'C']);
  });
});
