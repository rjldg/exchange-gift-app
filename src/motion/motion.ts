export interface RateStep {
  atMs: number;
  rate: number;
}

// The backdrop races at 4x as a spin starts, eases to 2.2x at 60% of it, and is back to normal when it lands.
export function spinRateSchedule(durationMs: number): RateStep[] {
  if (durationMs <= 0) return [{ atMs: 0, rate: 1 }];
  return [
    { atMs: 0, rate: 4 },
    { atMs: Math.round(durationMs * 0.6), rate: 2.2 },
    { atMs: durationMs, rate: 1 },
  ];
}

export const MOTION_TARGETS = '.backdrop .bd-layer *, svg[data-lit="true"] .wheel-light';

// Changing only the speed keeps every loop where it is, so nothing jumps back to its start.
export function setMotionRate(root: ParentNode, rate: number): void {
  for (const el of root.querySelectorAll(MOTION_TARGETS)) {
    if (typeof el.getAnimations !== 'function') continue;
    for (const animation of el.getAnimations()) animation.updatePlaybackRate(rate);
  }
}

const pulseTimers = new WeakMap<Element, Map<string, number>>();

// Adds a class for a while. Pulsing again restarts its CSS animation and its timer.
export function pulseClass(el: Element, cls: string, ms: number): void {
  const timers = pulseTimers.get(el) ?? new Map<string, number>();
  pulseTimers.set(el, timers);
  const previous = timers.get(cls);
  if (previous !== undefined) window.clearTimeout(previous);

  el.classList.remove(cls);
  // Reading layout here makes the browser notice the removal, so the re-added class replays its animation.
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
  timers.set(
    cls,
    window.setTimeout(() => {
      el.classList.remove(cls);
      timers.delete(cls);
    }, ms),
  );
}
