import { useCallback, useEffect, useRef } from 'react';
import { pulseClass, setMotionRate, spinRateSchedule } from './motion';
import { useMotionMode } from './MotionMode';

// Lets a screen's backdrop react to the game: faster during spins, a flash on landing, an alarm on a steal.
export function useStageMotion() {
  const { checkNow } = useMotionMode();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  const spinStarted = useCallback((durationMs: number) => {
    if (document.documentElement.dataset.motion === 'reduced') return;
    // A spin is the busiest moment, so it's also when to check whether the device keeps up.
    checkNow();
    clearTimers();
    for (const step of spinRateSchedule(durationMs)) {
      const apply = () => {
        if (stageRef.current) setMotionRate(stageRef.current, step.rate);
      };
      if (step.atMs === 0) apply();
      else timersRef.current.push(window.setTimeout(apply, step.atMs));
    }
  }, [checkNow]);

  const landed = useCallback(() => {
    if (stageRef.current) pulseClass(stageRef.current, 'stage--land', 1100);
  }, []);

  const alarm = useCallback(() => {
    if (stageRef.current) pulseClass(stageRef.current, 'stage--alarm', 2300);
  }, []);

  return { stageRef, spinStarted, landed, alarm };
}
