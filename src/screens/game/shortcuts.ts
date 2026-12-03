export type ShortcutCommand = 'primary' | 'steal' | 'undo' | 'mute' | 'fullscreen';

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
}

// Presenter clickers send →, PageDown or Space for "next". Their "back" keys (←, PageUp,
// Backspace) deliberately do nothing, so a mis-click can never undo a turn.
export function commandForKey(e: KeyLike): ShortcutCommand | null {
  if (e.altKey) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (e.ctrlKey || e.metaKey) return key === 'z' ? 'undo' : null;
  switch (key) {
    case ' ':
    case 'Enter':
    case 'ArrowRight':
    case 'PageDown':
      return 'primary';
    case 's':
      return 'steal';
    case 'u':
      return 'undo';
    case 'm':
      return 'mute';
    case 'f':
      return 'fullscreen';
    default:
      return null;
  }
}

// True when a key press belongs to a text box, so shortcuts must leave it alone.
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return (
    target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !== null
  );
}

export const SHORTCUT_LINES = [
  'Space or → — Spin / next',
  'S — Steal!',
  'U — Undo',
  'M — Mute',
  'F — Full screen',
] as const;
