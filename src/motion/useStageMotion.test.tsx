import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setMotionRate } from './motion';
import { useStageMotion } from './useStageMotion';

// jsdom has no Web Animations API, so the rate change itself is replaced; the schedule is what's under test.
vi.mock('./motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./motion')>()),
  setMotionRate: vi.fn(),
}));

let motion: ReturnType<typeof useStageMotion>;
function Stage() {
  motion = useStageMotion();
  return <div data-testid="stage" ref={motion.stageRef} />;
}

describe('useStageMotion', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(setMotionRate).mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    delete document.documentElement.dataset.motion;
  });

  it('speeds the backdrop up for a spin and eases back as it stops', () => {
    render(<Stage />);
    const stage = screen.getByTestId('stage');
    act(() => motion.spinStarted(1000));
    expect(setMotionRate).toHaveBeenLastCalledWith(stage, 4);
    act(() => vi.advanceTimersByTime(600));
    expect(setMotionRate).toHaveBeenLastCalledWith(stage, 2.2);
    act(() => vi.advanceTimersByTime(400));
    expect(setMotionRate).toHaveBeenLastCalledWith(stage, 1);
    expect(setMotionRate).toHaveBeenCalledTimes(3);
  });

  it('leaves the speed alone when reduced motion is on', () => {
    document.documentElement.dataset.motion = 'reduced';
    render(<Stage />);
    act(() => motion.spinStarted(1000));
    act(() => vi.advanceTimersByTime(1000));
    expect(setMotionRate).not.toHaveBeenCalled();
  });

  it('marks a landing and an alarm on the stage for a while', () => {
    render(<Stage />);
    const stage = screen.getByTestId('stage');
    act(() => motion.landed());
    expect(stage).toHaveClass('stage--land');
    act(() => vi.advanceTimersByTime(1100));
    expect(stage).not.toHaveClass('stage--land');
    act(() => motion.alarm());
    expect(stage).toHaveClass('stage--alarm');
    act(() => vi.advanceTimersByTime(2300));
    expect(stage).not.toHaveClass('stage--alarm');
  });
});
