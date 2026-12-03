import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { LookProvider } from './LookContext';
import { LookDialog, LookPicker } from './LookPicker';

describe('LookPicker', () => {
  it('marks the current look and reports a choice', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <LookProvider look="winter">
        <LookPicker onChange={onChange} />
      </LookProvider>,
    );
    expect(screen.getByRole('button', { name: 'Winter Night Lights' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Cozy Classic' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(screen.getByRole('button', { name: 'Cozy Classic' }));
    expect(onChange).toHaveBeenCalledWith('cozy');
  });
});

describe('LookDialog', () => {
  it('choosing a look applies it, then closes', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    render(<LookDialog onChange={(id) => calls.push(`change:${id}`)} onClose={() => calls.push('close')} />);
    await user.click(screen.getByRole('button', { name: 'Winter Night Lights' }));
    expect(calls).toEqual(['change:winter', 'close']);
  });

  it('closes with CLOSE, Esc or a click outside', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { container } = render(<LookDialog onChange={vi.fn()} onClose={onClose} />);
    await user.click(screen.getByRole('button', { name: 'CLOSE' }));
    await user.keyboard('{Escape}');
    await user.click(container.querySelector('.dialog-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
