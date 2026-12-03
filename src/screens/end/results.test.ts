import { it, expect } from 'vitest';
import { formatResults } from './results';
import { createGame, applyAction } from '../../game/engine';
import type { Action } from '../../game/types';

it('formats results by gift number with steal notes', () => {
  const steps: Action[] = [
    { type: 'nameLanded', name: 'Ana' },
    { type: 'giftLanded', gift: 2 },
    { type: 'steal', stealers: ['Ben'] },
    { type: 'giftLanded', gift: 3 },
    { type: 'noSteal' },
    { type: 'nameLanded', name: 'Carla' },
    { type: 'giftLanded', gift: 1 },
    { type: 'noSteal' },
  ];
  const s = steps.reduce(applyAction, createGame('Office Party', ['Ana', 'Ben', 'Carla']));
  expect(formatResults(s)).toBe('Office Party - who got what\n#1 Carla\n#2 Ben (stole from Ana)\n#3 Ana');
});
