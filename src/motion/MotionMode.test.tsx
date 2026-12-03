import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MotionModeProvider, useMotionMode } from './MotionMode';

// The real monitor times frames; here a slow device is simply announced when the check starts.
let slowDevice = false;
vi.mock('./frameMonitor', () => ({
  createFrameMonitor: (o: { onSlow: () => void }) => ({
    start: () => {
      if (slowDevice) o.onSlow();
    },
    stop: () => {},
  }),
}));

function stubReduceMotion(reduce: boolean) {
  window.matchMedia = vi.fn((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion: reduce'),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
}

function ShowMode() {
  return <span data-testid="mode">{useMotionMode().mode}</span>;
}

describe('MotionMode', () => {
  const originalMatchMedia = window.matchMedia;
  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    slowDevice = false;
    delete document.documentElement.dataset.motion;
  });

  it('reduce setting wins', () => {
    stubReduceMotion(true);
    slowDevice = true;
    render(
      <MotionModeProvider>
        <ShowMode />
      </MotionModeProvider>,
    );
    expect(screen.getByTestId('mode')).toHaveTextContent('reduced');
    expect(document.documentElement.dataset.motion).toBe('reduced');
  });

  it('slow device goes lite', () => {
    stubReduceMotion(false);
    slowDevice = true;
    render(
      <MotionModeProvider>
        <ShowMode />
      </MotionModeProvider>,
    );
    expect(screen.getByTestId('mode')).toHaveTextContent('lite');
    expect(document.documentElement.dataset.motion).toBe('lite');
  });

  it('full motion otherwise, and full without a provider', () => {
    stubReduceMotion(false);
    const { unmount } = render(
      <MotionModeProvider>
        <ShowMode />
      </MotionModeProvider>,
    );
    expect(screen.getByTestId('mode')).toHaveTextContent('full');
    unmount();
    render(<ShowMode />);
    expect(screen.getByTestId('mode')).toHaveTextContent('full');
  });
});
