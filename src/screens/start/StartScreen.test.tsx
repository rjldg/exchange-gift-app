import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { SAMPLE_NAMES } from '../../game/names';
import { StartScreen } from './StartScreen';

function renderStart(overrides: Partial<Parameters<typeof StartScreen>[0]> = {}) {
  const onStart = vi.fn();
  const onResume = vi.fn();
  const onDraftChange = vi.fn();
  const props = {
    initialTitle: 'Exchange Gift',
    initialPlayers: [...SAMPLE_NAMES],
    canResume: false,
    onDraftChange,
    onStart,
    onResume,
    ...overrides,
  };
  render(<StartScreen {...props} />);
  return { onStart, onResume, onDraftChange };
}

describe('StartScreen', () => {
  it('start screen lists the three looks', () => {
    renderStart({ onLookChange: vi.fn() });
    const options = ['Game Show Stage', 'Cozy Classic', 'Winter Night Lights'].map((name) =>
      screen.getByRole('button', { name }),
    );
    expect(options[0]).toHaveAttribute('aria-pressed', 'true');
    expect(options[1]).toHaveAttribute('aria-pressed', 'false');
  });

  it('start screen picks a look', async () => {
    const user = userEvent.setup();
    const onLookChange = vi.fn();
    renderStart({ onLookChange });
    await user.click(screen.getByRole('button', { name: 'Cozy Classic' }));
    expect(onLookChange).toHaveBeenCalledWith('cozy');
  });

  it('shows the default title and 25 sample players', () => {
    renderStart();
    expect(screen.getByLabelText('Game title')).toHaveValue('Exchange Gift');
    expect(screen.getByText(/25 players/)).toBeInTheDocument();
    expect(screen.getByText('1–25')).toBeInTheDocument();
  });

  it('adds a typed name on Enter and clears the box', async () => {
    const user = userEvent.setup();
    renderStart();
    const input = screen.getByLabelText('Add a player');
    await user.type(input, 'Zoe{Enter}');
    expect(screen.getByRole('button', { name: 'Remove Zoe' })).toBeInTheDocument();
    expect(input).toHaveValue('');
    expect(screen.getByText('1–26')).toBeInTheDocument();
  });

  it('explains a rejected name', async () => {
    const user = userEvent.setup();
    renderStart();
    const input = screen.getByLabelText('Add a player');
    await user.type(input, 'ana{Enter}');
    expect(screen.getByText('Ana is already in, so add a last initial.')).toBeInTheDocument();
  });

  it('typed comma list adds each name', async () => {
    const user = userEvent.setup();
    renderStart({ initialPlayers: ['Ana', 'Ben'] });
    await user.type(screen.getByLabelText('Add a player'), 'Zoe, Yuri{Enter}');
    expect(screen.getByRole('button', { name: 'Remove Zoe' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Yuri' })).toBeInTheDocument();
    expect(screen.getByText('Added 2.')).toBeInTheDocument();
  });

  it('a trailing comma is not part of the name', async () => {
    const user = userEvent.setup();
    renderStart({ initialPlayers: ['Ben', 'Carla'] });
    await user.type(screen.getByLabelText('Add a player'), 'Ana,{Enter}');
    expect(screen.getByRole('button', { name: 'Remove Ana' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Add a player'), ',{Enter}');
    expect(screen.getByText('Type a name first.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove ,' })).not.toBeInTheDocument();
  });

  it('pasted comma list without line breaks', async () => {
    const user = userEvent.setup();
    renderStart({ initialPlayers: ['Ana', 'Ben'] });
    await user.click(screen.getByLabelText('Add a player'));
    await user.paste('Zoe, Yuri');
    expect(screen.getByRole('button', { name: 'Remove Zoe' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Yuri' })).toBeInTheDocument();
  });

  it('pastes a messy list', async () => {
    const user = userEvent.setup();
    renderStart();
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.click(screen.getByRole('button', { name: 'REMOVE ALL' }));

    const input = screen.getByLabelText('Add a player');
    await user.click(input);
    const longName = 'Q'.repeat(30);
    await user.paste(`Zoe\r\n\r\n  Yuri \nzoe\n${longName}`);

    expect(screen.getByRole('button', { name: 'Remove Zoe' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Yuri' })).toBeInTheDocument();
    expect(
      screen.getByText(`Added 2. Skipped 2 (already in or too long): zoe, ${longName}.`),
    ).toBeInTheDocument();
  });

  it('removes a player with ×', async () => {
    const user = userEvent.setup();
    renderStart();
    await user.click(screen.getByRole('button', { name: 'Remove Ana' }));
    expect(screen.getByText(/24 players/)).toBeInTheDocument();
  });

  it('disables START GAME under 2 players', async () => {
    const user = userEvent.setup();
    renderStart();
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await user.click(screen.getByRole('button', { name: 'REMOVE ALL' }));
    await user.type(screen.getByLabelText('Add a player'), 'Ana{Enter}');

    expect(screen.getByRole('button', { name: 'START GAME' })).toBeDisabled();
    expect(screen.getByText('Add at least 2 players')).toBeInTheDocument();
  });

  it('starts with the edited title and players', async () => {
    const user = userEvent.setup();
    const { onStart } = renderStart();
    const titleInput = screen.getByLabelText('Game title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Office Party');
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    expect(onStart).toHaveBeenCalledWith('Office Party', [...SAMPLE_NAMES]);
  });

  it('blank title falls back to the default', async () => {
    const user = userEvent.setup();
    const { onStart } = renderStart();
    await user.clear(screen.getByLabelText('Game title'));
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    expect(onStart).toHaveBeenCalledWith('Exchange Gift', [...SAMPLE_NAMES]);
  });

  it('asks before replacing a saved game', async () => {
    const user = userEvent.setup();
    const { onStart } = renderStart({ canResume: true });
    await user.click(screen.getByRole('button', { name: 'START GAME' }));

    expect(screen.getByRole('dialog', { name: 'Start a new game?' })).toBeInTheDocument();
    expect(onStart).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'START NEW GAME' }));
    expect(onStart).toHaveBeenCalledWith('Exchange Gift', [...SAMPLE_NAMES]);
  });

  it('resume link only with a saved game', async () => {
    const user = userEvent.setup();
    renderStart({ canResume: false });
    expect(screen.queryByRole('button', { name: 'Resume the game in progress' })).not.toBeInTheDocument();

    const { onResume } = renderStart({ canResume: true });
    await user.click(screen.getByRole('button', { name: 'Resume the game in progress' }));
    expect(onResume).toHaveBeenCalledTimes(1);
  });

  it('reports drafts', async () => {
    const user = userEvent.setup();
    const { onDraftChange } = renderStart();
    await user.type(screen.getByLabelText('Add a player'), 'Zoe{Enter}');

    expect(onDraftChange).toHaveBeenLastCalledWith({
      title: 'Exchange Gift',
      players: [...SAMPLE_NAMES, 'Zoe'],
    });
  });

  it('shows a notice', () => {
    renderStart({ notice: 'Heads up' });
    expect(screen.getByText('Heads up')).toBeInTheDocument();
  });
});
