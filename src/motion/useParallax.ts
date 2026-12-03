import { useEffect, type RefObject } from 'react';

const toRange = (value: number) => Math.max(-1, Math.min(1, value)).toFixed(3);

// Shifts the backdrop layers a little with the mouse, like peering into the scene.
// Touch drags are ignored: on a phone that would just feel like the page slipping.
export function useParallax(stageRef: RefObject<HTMLElement | null>, enabled: boolean): void {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !enabled) return;
    let frame = 0;
    let px = '0';
    let py = '0';
    // Only the backdrop reads these, so setting them there spares the wheels a restyle every frame.
    // Looked up each time because the backdrop remounts when the look changes.
    const target = () => stage.querySelector<HTMLElement>('.backdrop') ?? stage;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      px = toRange((e.clientX / window.innerWidth) * 2 - 1);
      py = toRange((e.clientY / window.innerHeight) * 2 - 1);
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        target().style.setProperty('--px', px);
        target().style.setProperty('--py', py);
      });
    };
    const onLeave = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      target().style.setProperty('--px', '0');
      target().style.setProperty('--py', '0');
    };

    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerleave', onLeave);
    return () => {
      stage.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerleave', onLeave);
      if (frame) window.cancelAnimationFrame(frame);
      target().style.removeProperty('--px');
      target().style.removeProperty('--py');
    };
  }, [stageRef, enabled]);
}
