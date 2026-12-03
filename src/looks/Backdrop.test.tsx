import { render } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { applyAction, createGame } from '../game/engine';
import type { Action } from '../game/types';
import { EndScreen } from '../screens/end/EndScreen';
import { GameScreen } from '../screens/game/GameScreen';
import { StartScreen } from '../screens/start/StartScreen';
import { silentSound } from '../test/fakes';
import { Backdrop } from './Backdrop';
import { LookProvider } from './LookContext';
import { LOOK_IDS, type LookId } from './looks';

const backdropIn = (look: LookId) =>
  render(
    <LookProvider look={look}>
      <Backdrop />
    </LookProvider>,
  ).container;
const count = (root: ParentNode, selector: string) => root.querySelectorAll(selector).length;

describe('Backdrop', () => {
  it('cozy has fairy lights and two snow layers', () => {
    const c = backdropIn('cozy');
    expect(count(c, '.bd-bokeh')).toBe(11);
    expect(count(c, '.bd-snow--far')).toBe(1);
    expect(count(c, '.bd-snow--near')).toBe(1);
  });

  it('winter has stars, aurora, hill and string lights', () => {
    const c = backdropIn('winter');
    expect(count(c, '.bd-stars')).toBe(1);
    expect(count(c, '.bd-aurora')).toBe(2);
    expect(count(c, '.bd-hill')).toBe(1);
    expect(count(c, '.bd-string-bulb')).toBe(24);
  });

  it('gameshow has the LED wall and rays', () => {
    const c = backdropIn('gameshow');
    expect(count(c, '.bd-led-base')).toBe(1);
    expect(count(c, '.bd-led-wave')).toBe(1);
    expect(count(c, '.bd-rays')).toBe(1);
    expect(count(c, '.bd-beam')).toBe(2);
    expect(count(c, '.bd-siren')).toBe(2);
  });

  it('is hidden from screen readers and tagged with the look', () => {
    for (const look of LOOK_IDS) {
      const { container, unmount } = render(
        <LookProvider look={look}>
          <Backdrop />
        </LookProvider>,
      );
      const backdrop = container.querySelector('.backdrop');
      expect(backdrop, look).toHaveAttribute('aria-hidden', 'true');
      expect(backdrop, look).toHaveAttribute('data-backdrop', look);
      unmount();
    }
  });

  it('every screen has one backdrop', () => {
    const start = render(
      <StartScreen
        initialTitle="Party"
        initialPlayers={['Ana', 'Ben']}
        canResume={false}
        onDraftChange={vi.fn()}
        onStart={vi.fn()}
        onResume={vi.fn()}
      />,
    );
    expect(count(start.container, '.backdrop')).toBe(1);
    start.unmount();

    const game = render(
      <GameScreen
        state={createGame('Party', ['Ana', 'Ben', 'Carla'])}
        canUndo={false}
        muted={false}
        sound={silentSound()}
        spinDurationMs={0}
        onAction={vi.fn()}
        onUndo={vi.fn()}
        onToggleMute={vi.fn()}
        onRestart={vi.fn()}
      />,
    );
    expect(count(game.container, '.backdrop')).toBe(1);
    game.unmount();

    const actions: Action[] = [
      { type: 'nameLanded', name: 'Ana' },
      { type: 'giftLanded', gift: 1 },
      { type: 'noSteal' },
      { type: 'nameLanded', name: 'Ben' },
      { type: 'giftLanded', gift: 2 },
      { type: 'noSteal' },
    ];
    const finished = actions.reduce(applyAction, createGame('Party', ['Ana', 'Ben']));
    const end = render(<EndScreen state={finished} sound={silentSound()} onNewGame={vi.fn()} />);
    expect(count(end.container, '.backdrop')).toBe(1);
  });
});
