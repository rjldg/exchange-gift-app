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
