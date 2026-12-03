import { describe, it, expect } from 'vitest';
import { commandForKey, isTypingTarget } from './shortcuts';

const k = (key: string, mods: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) =>
  commandForKey({ key, ctrlKey: false, metaKey: false, altKey: false, ...mods });

describe('shortcuts', () => {
  it('maps keys to commands', () => {
    for (const key of [' ', 'Enter', 'ArrowRight', 'PageDown']) expect(k(key)).toBe('primary');
    expect(k('s')).toBe('steal');
    expect(k('S')).toBe('steal');
    expect(k('u')).toBe('undo');
    expect(k('z', { ctrlKey: true })).toBe('undo');
    expect(k('z', { metaKey: true })).toBe('undo');
    expect(k('m')).toBe('mute');
    expect(k('f')).toBe('fullscreen');
  });

  it('ignores back keys and modified keys', () => {
    for (const key of ['ArrowLeft', 'PageUp', 'Backspace', 'z', 'x']) expect(k(key)).toBeNull();
    expect(k('s', { ctrlKey: true })).toBeNull();
    expect(k(' ', { altKey: true })).toBeNull();
  });

  it('knows when someone is typing', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true);
    expect(isTypingTarget(document.createElement('button'))).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
