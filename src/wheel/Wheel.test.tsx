import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { LookProvider } from '../looks/LookContext';
import { LOOK_IDS, type LookId } from '../looks/looks';
import { STEAL_OFF_COLORS } from './geometry';
import { Wheel } from './Wheel';

const inLook = (look: LookId, ui: ReactElement) => render(<LookProvider look={look}>{ui}</LookProvider>);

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

describe('Wheel looks', () => {
  it("draws each look's lights", () => {
    const expected: [LookId, string, number][] = [
      ['cozy', '.wheel-light--sparkle', 14],
      ['winter', '.wheel-light--string', 21],
      ['gameshow', '.wheel-light--marquee', 28],
    ];
    for (const [look, selector, count] of expected) {
      const { container, unmount } = inLook(look, <Wheel labels={['A', 'B', 'C']} variant="names" lit />);
      expect(container.querySelectorAll(selector), look).toHaveLength(count);
      expect(container.querySelectorAll('.wheel-light'), look).toHaveLength(count);
      unmount();
    }
  });

  it("uses the look's slice colours", () => {
    const { container } = inLook('cozy', <Wheel labels={['A', 'B', 'C', 'D', 'E']} variant="names" lit />);
    const fills = [...container.querySelectorAll('[data-slice] path')].map((p) => p.getAttribute('fill'));
    expect(fills.slice(0, 2)).toEqual(['#b3202a', '#f3e9d2']);
  });

  it('steal-off wheel is the same in every look', () => {
    for (const look of LOOK_IDS) {
      const { container, unmount } = inLook(look, <Wheel labels={['A', 'B']} variant="stealOff" lit />);
      expect(container.querySelectorAll('.wheel-light--marquee'), look).toHaveLength(28);
      expect(container.querySelector('[data-slice] path'), look).toHaveAttribute('fill', STEAL_OFF_COLORS[0].fill);
      expect(container.querySelector('[data-hub-icon="bang"]'), look).not.toBeNull();
      unmount();
    }
  });

  it('hub icons follow the look', () => {
    const iconFor = (look: LookId, variant: 'names' | 'gifts') => {
      const { container, unmount } = inLook(look, <Wheel labels={['A', 'B']} variant={variant} lit />);
      const icon = container.querySelector('[data-hub-icon]')?.getAttribute('data-hub-icon');
      unmount();
      return icon;
    };
    expect(iconFor('winter', 'names')).toBe('snowflake');
    expect(iconFor('gameshow', 'names')).toBe('star');
    for (const look of LOOK_IDS) expect(iconFor(look, 'gifts'), look).toBe('gift');
  });

  it('viewBox follows the look', () => {
    const viewBoxFor = (look: LookId) => {
      const { container, unmount } = inLook(look, <Wheel labels={['A', 'B']} variant="names" lit />);
      const viewBox = container.querySelector('svg')?.getAttribute('viewBox');
      unmount();
      return viewBox;
    };
    expect(viewBoxFor('winter')).toBe('-610 -650 1220 1260');
    expect(viewBoxFor('cozy')).toBe('-560 -600 1120 1160');
  });
});
