import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { Wheel } from './Wheel';

const labelsOf = () => screen.getAllByTestId('wheel-label').map((e) => e.textContent);

describe('Wheel', () => {
  it('draws one labelled slice per item, in order', () => {
    render(<Wheel labels={['Ana', 'Ben', 'Carla']} variant="names" lit />);
    expect(labelsOf()).toEqual(['Ana', 'Ben', 'Carla']);
  });
  it('marks dimmed and highlighted states', () => {
    const { container } = render(<Wheel labels={['1', '2', '3']} variant="gifts" lit={false} highlightIndex={1} />);
    expect(container.querySelector('[data-wheel="gifts"]')).toHaveAttribute('data-lit', 'false');
    expect(screen.getByText('2').closest('[data-slice]')).toHaveAttribute('data-highlight', 'true');
  });
  it('renders a single item', () => {
    render(<Wheel labels={['Ana']} variant="names" lit />);
    expect(labelsOf()).toEqual(['Ana']);
  });
  it('spins to the requested slice and reports it once per request', () => {
    const onLanded = vi.fn(), onTick = vi.fn();
    const { rerender } = render(<Wheel labels={['A', 'B', 'C']} variant="names" lit onLanded={onLanded} onTick={onTick} />);
    const spin = { id: 1, index: 2, durationMs: 0 };
    rerender(<Wheel labels={['A', 'B', 'C']} variant="names" lit spin={spin} onLanded={onLanded} onTick={onTick} />);
    rerender(<Wheel labels={['A', 'B', 'C']} variant="names" lit spin={{ ...spin }} onLanded={onLanded} onTick={onTick} />);
    expect(onLanded).toHaveBeenCalledTimes(1);
    expect(onLanded).toHaveBeenCalledWith(2);
    expect(onTick).toHaveBeenCalled();
  });
});
