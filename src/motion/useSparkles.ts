import { useEffect, type RefObject } from 'react';
import { burst } from '../effects/confetti';

// Anything people read or press. Clicks there are for the game, not for sparkles.
const NOT_BACKDROP =
  'button, a, input, textarea, select, svg, h1, h2, h3, p, li, label, [role="dialog"], .dialog-backdrop, [data-no-sparkle]';

function hasOwnText(el: Element): boolean {
  return [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
}

// A click or tap on empty backdrop throws a small puff of sparkles in the look's colours.
export function useSparkles(
  stageRef: RefObject<HTMLElement | null>,
  colors: readonly string[],
  enabled: boolean,
): void {
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !enabled) return;
    const onClick = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element) || target.closest(NOT_BACKDROP) || hasOwnText(target)) return;
      burst('sparkle', colors, { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight });
    };
    stage.addEventListener('click', onClick);
    return () => stage.removeEventListener('click', onClick);
  }, [stageRef, colors, enabled]);
}
