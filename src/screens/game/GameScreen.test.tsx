import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, afterEach } from 'vitest';
import type { ReactNode } from 'react';
import { burst } from '../../effects/confetti';
import { applyAction, createGame } from '../../game/engine';
import type { Action, GameState } from '../../game/types';
import { LookProvider } from '../../looks/LookContext';
import { LOOKS, type LookId } from '../../looks/looks';
import { sequence, silentSound } from '../../test/fakes';
import { GameScreen } from './GameScreen';

vi.mock('../../effects/confetti', () => ({ burst: vi.fn() }));

const P3 = ['Ana', 'Ben', 'Carla'];
const play = (s: GameState, ...actions: Action[]) => actions.reduce(applyAction, s);

function renderGame(
  state: GameState,
  overrides: Partial<Parameters<typeof GameScreen>[0]> = {},
  look?: LookId,
) {
  const onAction = vi.fn();
  const onUndo = vi.fn();
  const onToggleMute = vi.fn();
  const onRestart = vi.fn();
  const sound = silentSound();
  const result = render(
    <GameScreen
      state={state}
      canUndo={false}
      muted={false}
      sound={sound}
      spinDurationMs={0}
      onAction={onAction}
      onUndo={onUndo}
      onToggleMute={onToggleMute}
      onRestart={onRestart}
      {...overrides}
    />,
    look
      ? { wrapper: ({ children }: { children: ReactNode }) => <LookProvider look={look}>{children}</LookProvider> }
      : undefined,
  );
  return { ...result, onAction, onUndo, onToggleMute, onRestart, sound };
}

describe('GameScreen', () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
  });

  it("pick-a-name shows WHO'S NEXT? with the names wheel lit", () => {
    const { container } = renderGame(createGame('Party', P3));
    expect(screen.getByText("WHO'S NEXT?")).toBeInTheDocument();
    expect(container.querySelector('[data-wheel="names"]')).toHaveAttribute('data-lit', 'true');
    expect(container.querySelector('[data-wheel="gifts"]')).toHaveAttribute('data-lit', 'false');
    expect(screen.getByText('NAMES · 3 LEFT')).toBeInTheDocument();
    expect(screen.getByText('GIFTS · 3 LEFT')).toBeInTheDocument();
  });

  it('spinning the names wheel reports the chosen name', async () => {
    const user = userEvent.setup();
    const { onAction, sound } = renderGame(createGame('Party', P3), { random: sequence(1) });
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(onAction).toHaveBeenCalledWith({ type: 'nameLanded', name: 'Ben' });
    expect(sound.land).toHaveBeenCalledTimes(1);
  });

  it('pick-a-gift spins the gift wheel', async () => {
    const user = userEvent.setup();
    const state = play(createGame('Party', P3), { type: 'nameLanded', name: 'Ben' });
    const { onAction } = renderGame(state, { random: sequence(2) });
    expect(screen.getByText('BEN')).toBeInTheDocument();
    expect(screen.getByText('is up! Spin for a gift')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(onAction).toHaveBeenCalledWith({ type: 'giftLanded', gift: 3 });
  });

  it('ignores a second SPIN! while turning', async () => {
    const user = userEvent.setup();
    const { onAction } = renderGame(createGame('Party', P3), {
      canUndo: true,
      random: sequence(0, 1),
      spinDurationMs: 200,
    });

    await user.dblClick(screen.getByRole('button', { name: 'SPIN!' }));

    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('menuitem', { name: 'Add player' })).toBeDisabled();

    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1), { timeout: 1500 });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('steal window offers STEAL! and NO STEAL', async () => {
    const user = userEvent.setup();
    const state = play(
      createGame('Party', P3),
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
    );
    const { onAction } = renderGame(state);
    expect(screen.getByText('#2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'STEAL!' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'NO STEAL ▸ NEXT NAME' }));
    expect(onAction).toHaveBeenCalledWith({ type: 'noSteal' });
  });

  it('last gift: no STEAL!, SEE RESULTS instead', async () => {
    const user = userEvent.setup();
    const state = play(
      createGame('Party', ['Ana', 'Ben']),
      { type: 'nameLanded', name: 'Ana' },
      { type: 'giftLanded', gift: 1 },
      { type: 'noSteal' },
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
    );
    const { onAction } = renderGame(state);
    expect(screen.queryByRole('button', { name: 'STEAL!' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'SEE RESULTS ▸' }));
    expect(onAction).toHaveBeenCalledWith({ type: 'noSteal' });
  });

  it('STEAL! picks one stealer from those still on the wheel', async () => {
    const user = userEvent.setup();
    const state = play(
      createGame('Party', P3),
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
    );
    const { onAction, sound } = renderGame(state);

    await user.click(screen.getByRole('button', { name: 'STEAL!' }));
    expect(screen.getByRole('button', { name: 'Ana' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Carla' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ben' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Carla' }));
    await user.click(screen.getByRole('button', { name: 'CARLA STEALS #2!' }));

    expect(onAction).toHaveBeenCalledWith({ type: 'steal', stealers: ['Carla'] });
    expect(sound.stolen).toHaveBeenCalledTimes(1);
  });

  it('steal-off phase reports the winner', async () => {
    const user = userEvent.setup();
    const state = play(
      createGame('Party', P3),
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
      { type: 'steal', stealers: ['Ana', 'Carla'] },
    );
    const { onAction, sound } = renderGame(state, { random: sequence(1) });
    expect(screen.getByText('STEAL-OFF!')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(onAction).toHaveBeenCalledWith({ type: 'stealOffLanded', winner: 'Carla' });
    expect(sound.stolen).toHaveBeenCalledTimes(1);
  });

  describe('keyboard and clicker shortcuts', () => {
    const press = (key: string) => fireEvent.keyDown(window, { key });
    const stealWindow = () =>
      play(createGame('Party', P3), { type: 'nameLanded', name: 'Ana' }, { type: 'giftLanded', gift: 2 });

    it('Space spins the names wheel', () => {
      const { onAction } = renderGame(createGame('Party', P3), { random: sequence(1) });
      press(' ');
      expect(onAction).toHaveBeenCalledWith({ type: 'nameLanded', name: 'Ben' });
    });

    it('Space with Undo focused only spins', async () => {
      const user = userEvent.setup();
      const { onAction, onUndo } = renderGame(createGame('Party', P3), { random: sequence(1), canUndo: true });
      screen.getByRole('button', { name: 'Undo' }).focus();
      await user.keyboard(' ');
      expect(onAction).toHaveBeenCalledTimes(1);
      expect(onAction).toHaveBeenCalledWith({ type: 'nameLanded', name: 'Ben' });
      expect(onUndo).not.toHaveBeenCalled();
    });

    it('back keys do nothing', () => {
      const { onAction, onUndo } = renderGame(createGame('Party', P3), { random: sequence(1), canUndo: true });
      for (const key of ['ArrowLeft', 'PageUp', 'Backspace']) press(key);
      expect(onAction).not.toHaveBeenCalled();
      expect(onUndo).not.toHaveBeenCalled();
    });

    it('steal window: Space is NO STEAL, S opens the picker', () => {
      const first = renderGame(stealWindow());
      press(' ');
      expect(first.onAction).toHaveBeenCalledWith({ type: 'noSteal' });
      first.unmount();

      renderGame(stealWindow());
      press('s');
      expect(screen.getByRole('dialog', { name: "Who's stealing gift #2?" })).toBeInTheDocument();
    });

    it('Space spins again after STOLEN!', () => {
      const state = play(stealWindow(), { type: 'steal', stealers: ['Ben'] });
      const { onAction } = renderGame(state, { random: sequence(0) });
      press(' ');
      expect(onAction).toHaveBeenCalledWith({ type: 'giftLanded', gift: state.giftWheel[0] });
    });

    it('Space spins the steal-off', () => {
      const state = play(stealWindow(), { type: 'steal', stealers: ['Ben', 'Carla'] });
      const { onAction } = renderGame(state, { random: sequence(1) });
      press(' ');
      expect(onAction).toHaveBeenCalledWith({ type: 'stealOffLanded', winner: 'Carla' });
    });

    it('no shortcuts while a pop-up is open or a wheel spins', async () => {
      const picker = renderGame(stealWindow());
      press('s');
      press(' ');
      expect(picker.onAction).not.toHaveBeenCalled();
      picker.unmount();

      const { onAction } = renderGame(createGame('Party', P3), { random: sequence(0, 1), spinDurationMs: 200 });
      press(' ');
      press(' ');
      await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1), { timeout: 1500 });
      await new Promise((r) => setTimeout(r, 300));
      expect(onAction).toHaveBeenCalledTimes(1);
    });

    it('Space during a spin presses no focused button', async () => {
      const user = userEvent.setup();
      const { onAction, onToggleMute } = renderGame(createGame('Party', P3), { random: sequence(0), spinDurationMs: 400 });
      screen.getByRole('button', { name: 'Mute sound' }).focus();
      await user.keyboard(' ');
      await user.keyboard(' ');
      await user.keyboard('{Enter}');
      await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1), { timeout: 1500 });
      expect(onToggleMute).not.toHaveBeenCalled();
    });

    it('a held key does not repeat the action', () => {
      const { onAction } = renderGame(stealWindow());
      fireEvent.keyDown(window, { key: ' ', repeat: true });
      expect(onAction).not.toHaveBeenCalled();
    });

    it('a window switch forgets held shortcut keys', () => {
      renderGame(createGame('Party', P3), { random: sequence(0) });
      fireEvent.keyDown(window, { key: ' ' });
      fireEvent.blur(window);
      const keyUp = createEvent.keyUp(window, { key: ' ' });
      fireEvent(window, keyUp);
      expect(keyUp.defaultPrevented).toBe(false);
    });

    it('U undoes, M mutes', () => {
      const { onUndo, onToggleMute } = renderGame(createGame('Party', P3), { canUndo: true });
      press('u');
      press('m');
      expect(onUndo).toHaveBeenCalledTimes(1);
      expect(onToggleMute).toHaveBeenCalledTimes(1);
    });

    it('menu lists the shortcuts', async () => {
      const user = userEvent.setup();
      renderGame(createGame('Party', P3));
      await user.click(screen.getByRole('button', { name: 'Menu' }));
      expect(screen.getByText('S — Steal!')).toBeInTheDocument();
      expect(screen.getByText('Space or → — Spin / next')).toBeInTheDocument();
    });
  });

  it('menu changes the look mid-game', async () => {
    const user = userEvent.setup();
    const onLookChange = vi.fn();
    renderGame(createGame('Party', P3), { onLookChange });
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Change look' }));
    expect(screen.getByRole('dialog', { name: 'Change look' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Winter Night Lights' }));
    expect(onLookChange).toHaveBeenCalledWith('winter');
    expect(screen.queryByRole('dialog', { name: 'Change look' })).not.toBeInTheDocument();
  });

  it("gift landing bursts confetti in the look's colours", async () => {
    vi.mocked(burst).mockClear();
    const user = userEvent.setup();
    renderGame(play(createGame('Party', P3), { type: 'nameLanded', name: 'Ben' }), { random: sequence(0) });
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(burst).toHaveBeenCalledWith('gift', LOOKS.gameshow.confetti, expect.any(Object));
  });

  it('names landing bursts too', async () => {
    vi.mocked(burst).mockClear();
    const user = userEvent.setup();
    renderGame(createGame('Party', P3), { random: sequence(1) });
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(burst).toHaveBeenCalledWith('gift', LOOKS.gameshow.confetti, expect.any(Object));
  });

  it('a steal sets off the alarm', () => {
    const state = play(
      createGame('Party', P3),
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
      { type: 'steal', stealers: ['Carla'] },
    );
    const { container } = renderGame(state);
    expect(container.querySelector('.stage')).toHaveClass('stage--alarm');
  });

  it("banner shows names in the look's case", () => {
    renderGame(play(createGame('Party', P3), { type: 'nameLanded', name: 'Ben' }), {}, 'cozy');
    expect(screen.getByText('Ben')).toBeInTheDocument();
    expect(screen.queryByText('BEN')).not.toBeInTheDocument();
  });

  it('after a steal the victim spins again from STOLEN!', async () => {
    const user = userEvent.setup();
    const state = play(
      createGame('Party', P3),
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
      { type: 'steal', stealers: ['Carla'] },
    );
    const { onAction } = renderGame(state, { random: sequence(0) });
    expect(screen.getByText('STOLEN!')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'BEN, SPIN AGAIN!' }));
    expect(screen.queryByText('STOLEN!')).not.toBeInTheDocument();
    expect(onAction).toHaveBeenCalledWith({ type: 'giftLanded', gift: state.giftWheel[0] });
  });

  it('undo, mute and add player', async () => {
    const user = userEvent.setup();
    const state = createGame('Party', P3);
    const { rerender, onUndo, onToggleMute, onAction, sound } = renderGame(state, {
      canUndo: false,
    });

    expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();

    rerender(
      <GameScreen
        state={state}
        canUndo={true}
        muted={false}
        sound={sound}
        spinDurationMs={0}
        onAction={onAction}
        onUndo={onUndo}
        onToggleMute={onToggleMute}
        onRestart={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onUndo).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Mute sound' }));
    expect(onToggleMute).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Add player' }));

    const input = screen.getByLabelText('Player name');
    await user.type(input, 'ana');
    await user.click(screen.getByRole('button', { name: 'ADD' }));
    expect(screen.getByText('Ana is already in, so add a last initial.')).toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, 'Zoe');
    await user.click(screen.getByRole('button', { name: 'ADD' }));
    expect(onAction).toHaveBeenCalledWith({ type: 'addPlayer', name: 'Zoe' });
    expect(screen.getByText('Zoe is in! Write #4 on their gift.')).toBeInTheDocument();
  });

  it('restart asks first', async () => {
    const user = userEvent.setup();
    const { onRestart } = renderGame(createGame('Party', P3));

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Restart game' }));
    expect(screen.getByRole('dialog', { name: 'Restart the game?' })).toBeInTheDocument();
    expect(onRestart).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'RESTART' }));
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  it('add player rejects lists', async () => {
    const user = userEvent.setup();
    const { onAction } = renderGame(createGame('Party', P3));
    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(screen.getByRole('menuitem', { name: 'Add player' }));
    await user.type(screen.getByLabelText('Player name'), 'Zoe, Yuri');
    await user.click(screen.getByRole('button', { name: 'ADD' }));
    expect(screen.getByText('Add one player at a time.')).toBeInTheDocument();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('ticker opens the full list', async () => {
    const user = userEvent.setup();
    const P9 = ['Ana', 'Ben', 'Carla', 'Dan', 'Ella', 'Felix', 'Gabby', 'Hannah', 'Ivan'];
    const rounds: Action[] = P9.slice(0, 8).flatMap((name, i) => [
      { type: 'nameLanded', name },
      { type: 'giftLanded', gift: i + 1 },
      { type: 'noSteal' },
    ]);
    renderGame(play(createGame('Party', P9), ...rounds));
    const ticker = screen.getByRole('button', { name: /^Claimed: \+2 more/ });
    expect(ticker).toHaveAccessibleDescription('Show all claimed gifts');
    await user.click(ticker);
    const dialog = screen.getByRole('dialog', { name: 'Who has what' });
    expect(dialog).toHaveTextContent('WHO HAS WHAT (8)');
    expect(dialog.querySelectorAll('li')).toHaveLength(8);
    expect(dialog).toHaveTextContent('Ana #1');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Who has what' })).not.toBeInTheDocument();
  });

  it('ticker shows claims with steal notes', () => {
    const state = play(
      createGame('Party', P3),
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
      { type: 'steal', stealers: ['Carla'] },
    );
    renderGame(state);
    expect(screen.getByText('Carla #2 (stole from Ben)')).toBeInTheDocument();
  });

  it('phone layout shows one wheel and a claims drawer', () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      media: '',
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    });
    const state = play(
      createGame('Party', P3),
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
    );
    const { container } = renderGame(state);
    expect(container.querySelectorAll('[data-wheel]')).toHaveLength(1);
    expect(screen.getByText('Claimed so far (1)')).toBeInTheDocument();
  });
});
