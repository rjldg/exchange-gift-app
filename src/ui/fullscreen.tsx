import { useEffect, useState } from 'react';
import './fullscreen.css';

// iPhone Safari, for one, can't make a page fullscreen; the button hides there.
export function isFullscreenSupported(doc: Document = document): boolean {
  return doc.fullscreenEnabled === true && typeof doc.documentElement.requestFullscreen === 'function';
}

export async function toggleFullscreen(doc: Document = document): Promise<void> {
  try {
    if (doc.fullscreenElement) await doc.exitFullscreen();
    else await doc.documentElement.requestFullscreen();
  } catch (err) {
    // The browser may refuse (no user gesture, a policy); the game carries on either way.
    console.warn('Full screen was refused', err);
  }
}

export function useFullscreen(doc: Document = document) {
  const [active, setActive] = useState(() => doc.fullscreenElement != null);
  useEffect(() => {
    const update = () => setActive(doc.fullscreenElement != null);
    doc.addEventListener('fullscreenchange', update);
    return () => doc.removeEventListener('fullscreenchange', update);
  }, [doc]);
  return { supported: isFullscreenSupported(doc), active, toggle: () => void toggleFullscreen(doc) };
}

export function FullscreenButton() {
  const { supported, active, toggle } = useFullscreen();
  if (!supported) return null;
  const label = active ? 'Exit full screen' : 'Full screen';
  return (
    <button type="button" className="corner-btn" aria-label={label} title={label} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="corner-icon">
        <path
          d={active ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
