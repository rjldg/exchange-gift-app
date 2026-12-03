import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { burst } from '../effects/confetti';
import { useParallax } from './useParallax';
import { useSparkles } from './useSparkles';

vi.mock('../effects/confetti', () => ({ burst: vi.fn() }));

const COLORS = ['#ffd84d', '#ffffff'];

function Stage({ parallax, sparkles }: { parallax: boolean; sparkles: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useParallax(ref, parallax);
  useSparkles(ref, COLORS, sparkles);
  return (
    <div data-testid="stage" ref={ref}>
      <div className="backdrop" data-testid="backdrop" />
      <div data-testid="empty" />
      <button type="button">Go</button>
      <p>Words</p>
      <div data-testid="texty">Some text</div>
      <div className="dialog-backdrop" data-testid="scrim" />
    </div>
  );
}

describe('mouse-follow', () => {
  it('follows the mouse only', async () => {
    render(<Stage parallax sparkles={false} />);
    const stage = screen.getByTestId('stage');
    const backdrop = screen.getByTestId('backdrop');
    fireEvent.pointerMove(stage, { pointerType: 'touch', clientX: 10, clientY: 10 });
    await new Promise((r) => setTimeout(r, 40));
    expect(backdrop.style.getPropertyValue('--px')).toBe('');

    fireEvent.pointerMove(stage, {
      pointerType: 'mouse',
      clientX: window.innerWidth * 0.75,
      clientY: window.innerHeight * 0.25,
    });
    await waitFor(() => expect(backdrop.style.getPropertyValue('--px')).toBe('0.500'));
    expect(backdrop.style.getPropertyValue('--py')).toBe('-0.500');
    // Only the backdrop restyles; the stage (and the wheels inside it) are left alone.
    expect(stage.style.getPropertyValue('--px')).toBe('');

    fireEvent.pointerLeave(stage);
    expect(backdrop.style.getPropertyValue('--px')).toBe('0');
  });

  it('does nothing when switched off', async () => {
    render(<Stage parallax={false} sparkles={false} />);
    const stage = screen.getByTestId('stage');
    fireEvent.pointerMove(stage, { pointerType: 'mouse', clientX: 700, clientY: 100 });
    await new Promise((r) => setTimeout(r, 40));
    expect(stage.style.getPropertyValue('--px')).toBe('');
  });
});

describe('tap sparkles', () => {
  it('sparkles only on empty backdrop', () => {
    vi.mocked(burst).mockClear();
    render(<Stage parallax={false} sparkles />);
    fireEvent.click(screen.getByTestId('empty'), { clientX: window.innerWidth / 2, clientY: window.innerHeight / 4 });
    expect(burst).toHaveBeenCalledWith('sparkle', COLORS, { x: 0.5, y: 0.25 });

    vi.mocked(burst).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    fireEvent.click(screen.getByText('Words'));
    fireEvent.click(screen.getByTestId('texty'));
    fireEvent.click(screen.getByTestId('scrim'));
    expect(burst).not.toHaveBeenCalled();
  });

  it('no sparkles when switched off', () => {
    vi.mocked(burst).mockClear();
    render(<Stage parallax={false} sparkles={false} />);
    fireEvent.click(screen.getByTestId('empty'));
    expect(burst).not.toHaveBeenCalled();
  });
});
