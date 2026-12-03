import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { LookProvider } from '../../looks/LookContext';
import { sequence, silentSound } from '../../test/fakes';
import { StealPicker } from './StealPicker';
import { StealOff } from './StealOff';
import { StolenOverlay } from './StolenOverlay';

describe('StealPicker', () => {
  it('lists only eligible names and filters by search', async () => {
    const user = userEvent.setup();
    render(
      <StealPicker
        gift={14}
        eligible={['Ben', 'Carla', 'Dan']}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Ben' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Carla' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Dan' })).toBeInTheDocument();

    await user.type(screen.getByLabelText('Find a name'), 'ca');

    expect(screen.getByRole('button', { name: 'Carla' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ben' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dan' })).not.toBeInTheDocument();
  });

  it('confirm label follows the selection', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <StealPicker
        gift={14}
        eligible={['Ben', 'Carla', 'Dan']}
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'TAP WHO SHOUTED' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Ben' }));
    expect(screen.getByRole('button', { name: 'BEN STEALS #14!' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Dan' }));
    const stealOffBtn = screen.getByRole('button', { name: 'STEAL-OFF! (2)' });
    expect(stealOffBtn).toBeEnabled();

    await user.click(stealOffBtn);
    expect(onConfirm).toHaveBeenCalledWith(['Ben', 'Dan']);
  });

  it('calls onCancel when CANCEL is clicked', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(
      <StealPicker
        gift={14}
        eligible={['Ben', 'Carla']}
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'CANCEL' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('StealOff', () => {
  it('spins to the random contender', async () => {
    const user = userEvent.setup();
    const onLanded = vi.fn();
    const sound = silentSound();
    render(
      <StealOff
        gift={14}
        contenders={['Ella', 'Kyle', 'Sofia']}
        random={sequence(1)}
        spinDurationMs={0}
        sound={sound}
        onLanded={onLanded}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(onLanded).toHaveBeenCalledWith('Kyle');
    expect(sound.land).not.toHaveBeenCalled();
  });

  it('ignores a double tap mid-spin', async () => {
    const user = userEvent.setup();
    const onLanded = vi.fn();
    const sound = silentSound();
    render(
      <StealOff
        gift={14}
        contenders={['Ella', 'Kyle', 'Sofia']}
        random={sequence(0, 1)}
        spinDurationMs={200}
        sound={sound}
        onLanded={onLanded}
      />,
    );

    await user.dblClick(screen.getByRole('button', { name: 'SPIN!' }));

    await waitFor(() => expect(onLanded).toHaveBeenCalledTimes(1), { timeout: 1500 });
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(onLanded).toHaveBeenCalledWith('Ella');
  });

  it('reports when a spin starts', async () => {
    const user = userEvent.setup();
    const onSpinStart = vi.fn();
    render(
      <StealOff
        gift={14}
        contenders={['Ella', 'Kyle']}
        random={sequence(0)}
        spinDurationMs={0}
        sound={silentSound()}
        onLanded={vi.fn()}
        onSpinStart={onSpinStart}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'SPIN!' }));
    expect(onSpinStart).toHaveBeenCalledWith(0);
  });

  it("lists contenders in the look's case", () => {
    render(
      <LookProvider look="cozy">
        <StealOff
          gift={14}
          contenders={['Ella', 'Kyle']}
          random={sequence(0)}
          spinDurationMs={0}
          sound={silentSound()}
          onLanded={vi.fn()}
        />
      </LookProvider>,
    );
    expect(screen.getByText('Ella', { selector: 'li' })).toBeInTheDocument();
    expect(screen.queryByText('ELLA', { selector: 'li' })).not.toBeInTheDocument();
  });
});

describe('StolenOverlay', () => {
  it('shows who stole what and calls onSpinAgain', async () => {
    const user = userEvent.setup();
    const onSpinAgain = vi.fn();
    render(
      <StolenOverlay
        stealer="Kyle"
        victim="Ana"
        gift={14}
        onSpinAgain={onSpinAgain}
      />,
    );

    expect(screen.getByText('STOLEN!')).toBeInTheDocument();
    expect(screen.getByText('KYLE takes gift #14 from ANA')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ANA, SPIN AGAIN!' }));
    expect(onSpinAgain).toHaveBeenCalledTimes(1);
  });

  it('overlay follows the look', () => {
    const show = (look: 'gameshow' | 'cozy') =>
      render(
        <LookProvider look={look}>
          <StolenOverlay stealer="Kyle" victim="Ana" gift={14} onSpinAgain={vi.fn()} />
        </LookProvider>,
      );
    const gameshow = show('gameshow');
    expect(screen.getByText('STOLEN!')).toBeInTheDocument();
    expect(gameshow.container.querySelectorAll('.stolen-siren')).toHaveLength(2);
    gameshow.unmount();

    const cozy = show('cozy');
    expect(screen.getByText('Stolen!')).toBeInTheDocument();
    expect(screen.getByText('Kyle takes gift #14 from Ana')).toBeInTheDocument();
    expect(cozy.container.querySelectorAll('.stolen-siren')).toHaveLength(0);
  });

  it('onShown is called once', () => {
    const onShown = vi.fn();
    const ui = <StolenOverlay stealer="Kyle" victim="Ana" gift={14} onSpinAgain={vi.fn()} onShown={onShown} />;
    const { rerender } = render(ui);
    rerender(ui);
    expect(onShown).toHaveBeenCalledTimes(1);
  });
});
