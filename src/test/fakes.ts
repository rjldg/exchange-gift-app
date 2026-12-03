import { vi } from 'vitest';
import type { RandomIndex } from '../game/random';
import type { SoundEngine } from '../sound/sound';

export function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

export function failingStorage(): Storage {
  return {
    length: 0,
    clear() {},
    getItem() {
      return null;
    },
    key() {
      return null;
    },
    removeItem() {},
    setItem() {
      const err = new Error('Storage quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    },
  };
}

export function sequence(...indexes: number[]): RandomIndex {
  let i = 0;
  return () => {
    if (i >= indexes.length) {
      throw new Error('sequence exhausted');
    }
    return indexes[i++];
  };
}

// For shuffles: always picks the last place, which leaves the list in its original order.
export const keepOrder: RandomIndex = (n) => n - 1;

export function silentSound(): SoundEngine {
  let isMuted = false;
  return {
    get muted() {
      return isMuted;
    },
    unlock: vi.fn(),
    setMuted: vi.fn((m: boolean) => {
      isMuted = m;
    }),
    tick: vi.fn(),
    land: vi.fn(),
    stolen: vi.fn(),
    celebrate: vi.fn(),
  };
}
