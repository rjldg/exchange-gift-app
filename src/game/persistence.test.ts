import { describe, it, expect, afterEach } from 'vitest';
import { saveGame, loadGame, clearGame, saveSetup, loadSetup, saveMuted, loadMuted, saveLook, loadLook, getStorage, GAME_KEY } from './persistence';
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
    const h = run(
      { type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 1 }, { type: 'noSteal' },
      { type: 'nameLanded', name: 'Ben' }, { type: 'giftLanded', gift: 2 }, { type: 'noSteal' },
      { type: 'nameLanded', name: 'Carla' }, { type: 'giftLanded', gift: 3 }, { type: 'noSteal' },
      { type: 'nameLanded', name: 'Dan' }, { type: 'giftLanded', gift: 4 }, { type: 'noSteal' },
    );
    saveGame(s, h);
    expect(loadGame(s)).toEqual({ status: 'ok', history: h });
  });
  it('reports none when nothing is saved, and after clearing', () => {
    const s = memoryStorage();
    expect(loadGame(s)).toEqual({ status: 'none' });
    saveGame(s, phases.stealOff);
    clearGame(s);
    expect(loadGame(s)).toEqual({ status: 'none' });
  });
  it.each([
    ['bad JSON', '{oops'],
    ['wrong version', JSON.stringify({ version: 99, history: phases.stealOff })],
    ['wrong shape', JSON.stringify({ version: 1, history: { past: [], present: { title: 1 } } })],
    ['rule-breaking state', JSON.stringify({ version: 1, history: { past: [], present: { ...phases.stealOff.present, giftWheel: [] } } })],
  ])('reports invalid for %s', (_, raw) => {
    const s = memoryStorage();
    s.setItem(GAME_KEY, raw);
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
    expect(loadMuted(s)).toBe(false);
    saveMuted(s, true);
    expect(loadMuted(s)).toBe(true);
  });
  it('round-trips the look', () => {
    const s = memoryStorage();
    saveLook(s, 'winter');
    expect(loadLook(s)).toBe('winter');
  });
  it('bad or missing look falls back to gameshow', () => {
    const s = memoryStorage();
    expect(loadLook(s)).toBe('gameshow');
    for (const bad of ['', 'neon', 'Cozy']) {
      s.setItem('gift-exchange:look', bad);
      expect(loadLook(s)).toBe('gameshow');
    }
    expect(loadLook(null)).toBe('gameshow');
    expect(loadLook(failingStorage())).toBe('gameshow');
    const blocked = Object.assign(memoryStorage(), {
      getItem(): string | null {
        throw new Error('blocked');
      },
    });
    expect(loadLook(blocked)).toBe('gameshow');
    expect(() => saveLook(failingStorage(), 'cozy')).not.toThrow();
    expect(() => saveLook(null, 'cozy')).not.toThrow();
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
