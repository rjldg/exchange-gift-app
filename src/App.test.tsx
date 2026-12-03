import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { createGame } from './game/engine';
import { record, startHistory } from './game/history';
import { GAME_KEY } from './game/persistence';
import type { Action } from './game/types';
import { EndScreen } from './screens/end/EndScreen';
import { keepOrder, memoryStorage, sequence, silentSound } from './test/fakes';
import App from './App';

async function setupPlayers(user: ReturnType<typeof userEvent.setup>, names: string[]) {
  await user.click(screen.getByRole('button', { name: 'Clear all' }));
  await user.click(screen.getByRole('button', { name: 'REMOVE ALL' }));
  const input = screen.getByLabelText('Add a player');
  for (const name of names) {
    await user.type(input, `${name}{Enter}`);
  }
}

describe('App full-game flows', () => {
  it('a first-time visitor sees the Exchange Gift title on the page and the browser tab', () => {
    render(<App shuffleRandom={keepOrder} storage={memoryStorage()} spinDurationMs={0} sound={silentSound()} />);

    expect(screen.getByLabelText('Game title')).toHaveValue('Exchange Gift');
    expect(document.title).toBe('Exchange Gift');
  });

  it('plays a full 3-player game with no steals to the end screen', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(0, 0, 0, 0, 0, 0)} spinDurationMs={0} sound={silentSound()} />);

    await setupPlayers(user, ['Ana', 'Ben', 'Carla']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    for (let round = 0; round < 3; round++) {
      await user.click(screen.getByRole('button', { name: 'SPIN!' }));
      await user.click(screen.getByRole('button', { name: 'SPIN!' }));
      if (round < 2) {
        await user.click(screen.getByRole('button', { name: 'NO STEAL ▸ NEXT NAME' }));
      } else {
        await user.click(screen.getByRole('button', { name: 'SEE RESULTS ▸' }));
      }
    }

    expect(screen.getByText('WHO GOT WHAT')).toBeInTheDocument();
    const rows = screen.getAllByTestId('result-row');
    expect(rows).toHaveLength(3);
    expect(screen.getByText('Ana')).toBeInTheDocument();
    expect(screen.getByText('Ben')).toBeInTheDocument();
    expect(screen.getByText('Carla')).toBeInTheDocument();
    expect(screen.getByText('#1')).toBeInTheDocument();
    expect(screen.getByText('#2')).toBeInTheDocument();
    expect(screen.getByText('#3')).toBeInTheDocument();
  });

  it('a single steal sends the victim back to the gift wheel', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(0, 0, 0)} spinDurationMs={0} sound={silentSound()} />);

    await setupPlayers(user, ['Ana', 'Ben', 'Carla']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    // Ana spins name -> Ana, spins gift -> #1
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));

    // Ben steals #1
    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    await user.click(screen.getByRole('button', { name: 'Ben' }));
    await user.click(screen.getByRole('button', { name: 'BEN STEALS #1!' }));

    expect(screen.getByText('BEN takes gift #1 from ANA')).toBeInTheDocument();

    // Ana spins again -> gets #2
    await user.click(screen.getByRole('button', { name: 'ANA, SPIN AGAIN!' }));

    // Open steal picker on Ana's new gift: Ben is no longer eligible
    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    expect(screen.queryByRole('button', { name: 'Ben' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Carla' })).toBeInTheDocument();
  });

  it('a steal-off between two shouters', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    // name=0(Ana), gift=0(#1), stealOff=1(Carla), victim next gift=0(#2)
    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(0, 0, 1, 0)} spinDurationMs={0} sound={silentSound()} />);

    await setupPlayers(user, ['Ana', 'Ben', 'Carla', 'Dan']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));

    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    await user.click(screen.getByRole('button', { name: 'Ben' }));
    await user.click(screen.getByRole('button', { name: 'Carla' }));
    await user.click(screen.getByRole('button', { name: 'STEAL-OFF! (2)' }));

    // Steal-off spins -> lands on Carla (index 1)
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(screen.getByText('CARLA takes gift #1 from ANA')).toBeInTheDocument();

    // Ana spins again -> lands #2; Ben stayed on names wheel so can steal!
    await user.click(screen.getByRole('button', { name: 'ANA, SPIN AGAIN!' }));
    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    expect(screen.getByRole('button', { name: 'Ben' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Carla' })).not.toBeInTheDocument();
  });

  it('resumes mid steal-off after a reload', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    const first = render(
      <App shuffleRandom={keepOrder} storage={s} random={sequence(0, 0)} spinDurationMs={0} sound={silentSound()} />,
    );

    await setupPlayers(user, ['Ana', 'Ben', 'Carla', 'Dan']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    await user.click(screen.getByRole('button', { name: 'Ben' }));
    await user.click(screen.getByRole('button', { name: 'Carla' }));
    await user.click(screen.getByRole('button', { name: 'STEAL-OFF! (2)' }));

    first.unmount();

    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(0)} spinDurationMs={0} sound={silentSound()} />);
    await user.click(screen.getByRole('button', { name: 'Resume the game in progress' }));

    expect(screen.getByText('STEAL-OFF!')).toBeInTheDocument();
    expect(screen.getByText('BEN')).toBeInTheDocument();
    expect(screen.getByText('CARLA')).toBeInTheDocument();
  });

  it('resumes the STOLEN! moment after a reload', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    const first = render(
      <App shuffleRandom={keepOrder} storage={s} random={sequence(0, 0)} spinDurationMs={0} sound={silentSound()} />,
    );

    await setupPlayers(user, ['Ana', 'Ben', 'Carla']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    await user.click(screen.getByRole('button', { name: 'Ben' }));
    await user.click(screen.getByRole('button', { name: 'BEN STEALS #1!' }));

    first.unmount();

    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(0)} spinDurationMs={0} sound={silentSound()} />);
    await user.click(screen.getByRole('button', { name: 'Resume the game in progress' }));

    expect(screen.getByText('STOLEN!')).toBeInTheDocument();
    expect(screen.getByText('BEN takes gift #1 from ANA')).toBeInTheDocument();
  });

  it('undo after a steal restores it', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(0, 0)} spinDurationMs={0} sound={silentSound()} />);

    await setupPlayers(user, ['Ana', 'Ben', 'Carla']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    await user.click(screen.getByRole('button', { name: 'Ben' }));
    await user.click(screen.getByRole('button', { name: 'BEN STEALS #1!' }));

    await user.click(screen.getByRole('button', { name: 'Undo' }));

    expect(screen.getByText('GIFT CLAIMED')).toBeInTheDocument();
    expect(screen.getByText('ANA')).toBeInTheDocument();
    expect(screen.getByText('#1')).toBeInTheDocument();
  });

  it('junk in storage: notice and a fresh start', () => {
    const s = memoryStorage();
    s.setItem(GAME_KEY, '{oops');
    render(<App shuffleRandom={keepOrder} storage={s} spinDurationMs={0} sound={silentSound()} />);

    expect(
      screen.getByText("We couldn't read the saved game, so we started fresh."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Resume the game in progress' }),
    ).not.toBeInTheDocument();
  });

  it('no storage at all: still playable', async () => {
    const user = userEvent.setup();
    render(<App shuffleRandom={keepOrder} storage={null} random={sequence(0, 0, 0, 0)} spinDurationMs={0} sound={silentSound()} />);

    expect(
      screen.getByText("This browser can't save the game, so a refresh will lose progress."),
    ).toBeInTheDocument();

    await setupPlayers(user, ['Ana', 'Ben']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'NO STEAL ▸ NEXT NAME' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SEE RESULTS ▸' }));

    expect(screen.getByText('WHO GOT WHAT')).toBeInTheDocument();
  });

  it('a rule error shows Something went wrong, and the save survives', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(99)} spinDurationMs={0} sound={silentSound()} />);

    await setupPlayers(user, ['Ana', 'Ben']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));

    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Back to start screen' }));
    const resumeBtn = screen.getByRole('button', { name: 'Resume the game in progress' });
    expect(resumeBtn).toBeInTheDocument();

    await user.click(resumeBtn);
    expect(screen.getByText("WHO'S NEXT?")).toBeInTheDocument();
  });

  it('new game from the end screen keeps the players', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(0, 0, 0, 0)} spinDurationMs={0} sound={silentSound()} />);

    await setupPlayers(user, ['Ana', 'Ben']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'NO STEAL ▸ NEXT NAME' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'SEE RESULTS ▸' }));

    await user.click(screen.getByRole('button', { name: 'NEW GAME' }));
    expect(screen.getByRole('dialog', { name: 'Start a new game?' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'NEW GAME' }).at(-1)!);

    expect(screen.getByRole('button', { name: 'Remove Ana' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Ben' })).toBeInTheDocument();
    expect(screen.getByText(/2 players/)).toBeInTheDocument();
  });

  it('applies the default look', () => {
    delete document.documentElement.dataset.look;
    render(<App shuffleRandom={keepOrder} storage={memoryStorage()} spinDurationMs={0} sound={silentSound()} />);

    expect(document.documentElement.dataset.look).toBe('gameshow');
  });

  it('restores a saved look', () => {
    const s = memoryStorage();
    s.setItem('gift-exchange:look', 'cozy');
    render(<App shuffleRandom={keepOrder} storage={s} spinDurationMs={0} sound={silentSound()} />);

    expect(document.documentElement.dataset.look).toBe('cozy');
  });

  it('old saves resume in the default look', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    // A save from before looks existed: a game in the steal window and no look key.
    const actions: Action[] = [
      { type: 'nameLanded', name: 'Ana' },
      { type: 'giftLanded', gift: 1 },
    ];
    const history = actions.reduce(record, startHistory(createGame('Party', ['Ana', 'Ben', 'Carla'])));
    s.setItem(GAME_KEY, JSON.stringify({ version: 1, history }));
    delete document.documentElement.dataset.look;
    render(<App shuffleRandom={keepOrder} storage={s} spinDurationMs={0} sound={silentSound()} />);

    await user.click(screen.getByRole('button', { name: 'Resume the game in progress' }));

    expect(screen.getByText('GIFT CLAIMED')).toBeInTheDocument();
    expect(document.documentElement.dataset.look).toBe('gameshow');
  });

  it('App applies and saves the choice', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    const first = render(<App shuffleRandom={keepOrder} storage={s} spinDurationMs={0} sound={silentSound()} />);
    await user.click(screen.getByRole('button', { name: 'Cozy Classic' }));
    expect(document.documentElement.dataset.look).toBe('cozy');
    expect(s.getItem('gift-exchange:look')).toBe('cozy');
    first.unmount();

    delete document.documentElement.dataset.look;
    render(<App shuffleRandom={keepOrder} storage={s} spinDurationMs={0} sound={silentSound()} />);
    expect(document.documentElement.dataset.look).toBe('cozy');
  });

  it('switching look mid-spin keeps the result', async () => {
    const user = userEvent.setup();
    const s = memoryStorage();
    render(<App shuffleRandom={keepOrder} storage={s} random={sequence(1)} spinDurationMs={1000} sound={silentSound()} />);
    await setupPlayers(user, ['Ana', 'Ben', 'Carla']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Change look' }));
    await user.click(screen.getByRole('button', { name: 'Cozy Classic' }));
    // Still mid-spin: the look changed before the wheel stopped.
    expect(document.documentElement.dataset.look).toBe('cozy');
    expect(screen.queryByText('PICK A GIFT')).not.toBeInTheDocument();

    expect(await screen.findByText('PICK A GIFT', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(document.querySelector('.game-who-name')).toHaveTextContent('Ben');

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByText("WHO'S NEXT?")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  });

  it('blocked storage still switches', async () => {
    const user = userEvent.setup();
    render(<App shuffleRandom={keepOrder} storage={null} spinDurationMs={0} sound={silentSound()} />);
    await user.click(screen.getByRole('button', { name: 'Winter Night Lights' }));
    expect(document.documentElement.dataset.look).toBe('winter');
  });

  it('F toggles fullscreen except while typing', async () => {
    const user = userEvent.setup();
    const request = vi.fn(async () => {});
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    document.documentElement.requestFullscreen = request;
    try {
      render(<App shuffleRandom={keepOrder} storage={memoryStorage()} spinDurationMs={0} sound={silentSound()} />);
      fireEvent.keyDown(document.body, { key: 'f' });
      expect(request).toHaveBeenCalledTimes(1);

      await user.type(screen.getByLabelText('Add a player'), 'f');
      expect(request).toHaveBeenCalledTimes(1);
    } finally {
      delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
      delete (document.documentElement as { requestFullscreen?: unknown }).requestFullscreen;
    }
  });

  it('F waits while the menu is open and ignores a held key', async () => {
    const user = userEvent.setup();
    const request = vi.fn(async () => {});
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true });
    document.documentElement.requestFullscreen = request;
    try {
      render(<App shuffleRandom={keepOrder} storage={memoryStorage()} spinDurationMs={0} sound={silentSound()} />);
      await user.click(screen.getByRole('button', { name: 'START GAME' }));
      await user.click(screen.getByRole('button', { name: 'Menu' }));
      fireEvent.keyDown(document.body, { key: 'f' });
      expect(request).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Menu' }));
      fireEvent.keyDown(document.body, { key: 'f', repeat: true });
      expect(request).not.toHaveBeenCalled();
    } finally {
      delete (document as { fullscreenEnabled?: boolean }).fullscreenEnabled;
      delete (document.documentElement as { requestFullscreen?: unknown }).requestFullscreen;
    }
  });

  it('the phone browser bar follows the look', () => {
    // Earlier renders in this file may have added one already; start from a single tag.
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#5e0b17';
    document.head.append(meta);
    try {
      const s = memoryStorage();
      s.setItem('gift-exchange:look', 'cozy');
      render(<App shuffleRandom={keepOrder} storage={s} spinDurationMs={0} sound={silentSound()} />);
      expect(meta.content).toBe('#0f3828');
    } finally {
      meta.remove();
    }
  });

  it('App shuffles the names wheel', async () => {
    const user = userEvent.setup();
    render(<App storage={memoryStorage()} shuffleRandom={sequence(0, 0)} spinDurationMs={0} sound={silentSound()} />);
    await setupPlayers(user, ['Ana', 'Ben', 'Carla']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));
    const names = [...document.querySelectorAll('[data-wheel="names"] [data-testid="wheel-label"]')].map((e) => e.textContent);
    expect(names).toEqual(['Ben', 'Carla', 'Ana']);
  });

  it('every new game reshuffles', async () => {
    const user = userEvent.setup();
    const shuffle = vi.fn(keepOrder);
    render(<App storage={memoryStorage()} shuffleRandom={shuffle} spinDurationMs={0} sound={silentSound()} />);
    await setupPlayers(user, ['Ana', 'Ben', 'Carla']);
    await user.click(screen.getByRole('button', { name: 'START GAME' }));
    expect(shuffle).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Restart game' }));
    await user.click(screen.getByRole('button', { name: 'RESTART' }));
    await user.click(screen.getByRole('button', { name: 'START GAME' }));
    expect(shuffle).toHaveBeenCalledTimes(4);
  });

  it('displays all 25 players in a 5-column grid on the end screen', () => {
    const players = Array.from({ length: 25 }, (_, i) => `Player ${i + 1}`);
    const claims = players.map((player, i) => ({
      player,
      gift: 25 - i,
      ...(i === 0 ? { stoleFrom: 'Player 2' } : {}),
    }));
    const state = {
      title: 'Big Party',
      players,
      namesWheel: [],
      giftWheel: [],
      claims,
      nextGift: 26,
      phase: { kind: 'over' as const },
    };
    const { container } = render(
      <EndScreen state={state} sound={silentSound()} onNewGame={() => {}} />,
    );
    const rows = screen.getAllByTestId('result-row');
    expect(rows).toHaveLength(25);
    expect(rows[0]).toHaveTextContent('#1');
    expect(rows[24]).toHaveTextContent('#25');
    expect(container.querySelector('.end-list--cols-5')).toBeInTheDocument();
  });
});
