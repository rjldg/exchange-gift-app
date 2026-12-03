import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, it, expect, vi } from 'vitest';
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

function stubClipboard(writeText: () => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(writeText) } });
  return navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
}

describe('EndScreen copy results', () => {
  afterEach(() => {
    delete (navigator as { clipboard?: unknown }).clipboard;
  });

  it('copy results succeeds', async () => {
    const user = userEvent.setup();
    render(<EndScreen state={finished} sound={silentSound()} onNewGame={vi.fn()} />);
    const writeText = stubClipboard(async () => {});
    await user.click(screen.getByRole('button', { name: 'COPY RESULTS' }));
    expect(writeText).toHaveBeenCalledWith('Party - who got what\n#1 Ana\n#2 Ben');
    expect(screen.getByText('Copied! Paste it in your group chat.')).toBeInTheDocument();
  });

  it('copy results falls back', async () => {
    const user = userEvent.setup();
    render(<EndScreen state={finished} sound={silentSound()} onNewGame={vi.fn()} />);
    stubClipboard(async () => {
      throw new Error('denied');
    });
    await user.click(screen.getByRole('button', { name: 'COPY RESULTS' }));
    expect(
      await screen.findByText("Couldn't copy automatically. Select the text and copy it."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Results text')).toHaveValue('Party - who got what\n#1 Ana\n#2 Ben');
  });
});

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
