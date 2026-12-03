import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { burst } from '../../effects/confetti';
import { applyAction, createGame } from '../../game/engine';
import type { Action } from '../../game/types';
import { LookProvider } from '../../looks/LookContext';
import { LOOKS } from '../../looks/looks';
import { silentSound } from '../../test/fakes';
import { EndScreen } from './EndScreen';

vi.mock('../../effects/confetti', () => ({ burst: vi.fn() }));

const actions: Action[] = [
  { type: 'nameLanded', name: 'Ana' },
  { type: 'giftLanded', gift: 1 },
  { type: 'noSteal' },
  { type: 'nameLanded', name: 'Ben' },
  { type: 'giftLanded', gift: 2 },
  { type: 'noSteal' },
];
const finished = actions.reduce(applyAction, createGame('Party', ['Ana', 'Ben']));

describe('EndScreen', () => {
  it("celebrates in the look's colours", () => {
    render(
      <LookProvider look="cozy">
        <EndScreen state={finished} sound={silentSound()} onNewGame={vi.fn()} />
      </LookProvider>,
    );
    expect(burst).toHaveBeenCalledWith('finale', LOOKS.cozy.confetti);
  });
});
