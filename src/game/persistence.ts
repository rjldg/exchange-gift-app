import { DEFAULT_LOOK, isLookId, type LookId } from '../looks/looks';
import { assertInvariants } from './engine';
import type { History } from './history';
import type { Claim, GameState, Phase } from './types';

export const GAME_KEY = 'gift-exchange:game';
export const SETUP_KEY = 'gift-exchange:setup';
export const MUTED_KEY = 'gift-exchange:muted';
export const LOOK_KEY = 'gift-exchange:look';
export const SAVE_VERSION = 1;

export type LoadResult =
  | { status: 'none' }
  | { status: 'ok'; history: History }
  | { status: 'invalid' };

export interface SetupDraft {
  title: string;
  players: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isIntArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'number' && Number.isInteger(item));
}

function isValidClaim(value: unknown): value is Claim {
  if (!isRecord(value)) return false;
  if (typeof value.player !== 'string') return false;
  if (typeof value.gift !== 'number' || !Number.isInteger(value.gift)) return false;
  if (value.stoleFrom !== undefined && typeof value.stoleFrom !== 'string') return false;
  return true;
}

function isValidPhase(value: unknown): value is Phase {
  if (!isRecord(value) || typeof value.kind !== 'string') return false;
  switch (value.kind) {
    case 'pickName':
    case 'over':
      return true;
    case 'pickGift':
      if (typeof value.player !== 'string') return false;
      if (value.stolen !== undefined) {
        if (!isRecord(value.stolen)) return false;
        if (typeof value.stolen.by !== 'string') return false;
        if (typeof value.stolen.gift !== 'number' || !Number.isInteger(value.stolen.gift)) return false;
      }
      return true;
    case 'stealWindow':
      return (
        typeof value.player === 'string' &&
        typeof value.gift === 'number' &&
        Number.isInteger(value.gift)
      );
    case 'stealOff':
      return (
        typeof value.player === 'string' &&
        typeof value.gift === 'number' &&
        Number.isInteger(value.gift) &&
        isStringArray(value.contenders)
      );
    default:
      return false;
  }
}

function isValidGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  if (typeof value.title !== 'string') return false;
  if (!isStringArray(value.players)) return false;
  if (!isStringArray(value.namesWheel)) return false;
  if (!isIntArray(value.giftWheel)) return false;
  if (!Array.isArray(value.claims) || !value.claims.every(isValidClaim)) return false;
  if (typeof value.nextGift !== 'number' || !Number.isInteger(value.nextGift)) return false;
  if (!isValidPhase(value.phase)) return false;
  return true;
}

export function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

export function saveGame(storage: Storage | null, history: History): boolean {
  if (!storage) return false;
  try {
    storage.setItem(GAME_KEY, JSON.stringify({ version: SAVE_VERSION, history }));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(storage: Storage | null): LoadResult {
  if (!storage) return { status: 'none' };
  let raw: string | null;
  try {
    raw = storage.getItem(GAME_KEY);
  } catch {
    return { status: 'invalid' };
  }
  if (raw === null) return { status: 'none' };

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== SAVE_VERSION) {
      return { status: 'invalid' };
    }
    const history = parsed.history;
    if (!isRecord(history) || !Array.isArray(history.past)) {
      return { status: 'invalid' };
    }
    if (!isValidGameState(history.present)) {
      return { status: 'invalid' };
    }
    for (const pastState of history.past) {
      if (!isValidGameState(pastState)) {
        return { status: 'invalid' };
      }
      assertInvariants(pastState);
    }
    assertInvariants(history.present);
    return {
      status: 'ok',
      history: {
        past: history.past as GameState[],
        present: history.present,
      },
    };
  } catch {
    return { status: 'invalid' };
  }
}

export function clearGame(storage: Storage | null): void {
  if (!storage) return;
  try {
    storage.removeItem(GAME_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function saveSetup(storage: Storage | null, draft: SetupDraft): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SETUP_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function loadSetup(storage: Storage | null): SetupDraft | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SETUP_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || typeof parsed.title !== 'string' || !isStringArray(parsed.players)) {
      return null;
    }
    return { title: parsed.title, players: parsed.players };
  } catch {
    return null;
  }
}

export function saveMuted(storage: Storage | null, muted: boolean): void {
  if (!storage) return;
  try {
    storage.setItem(MUTED_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage write errors
  }
}

export function loadMuted(storage: Storage | null): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveLook(storage: Storage | null, look: LookId): void {
  if (!storage) return;
  try {
    storage.setItem(LOOK_KEY, look);
  } catch {
    // Blocked or full storage: the look still applies for this visit
  }
}

export function loadLook(storage: Storage | null): LookId {
  if (!storage) return DEFAULT_LOOK;
  try {
    const saved = storage.getItem(LOOK_KEY);
    return isLookId(saved) ? saved : DEFAULT_LOOK;
  } catch {
    return DEFAULT_LOOK;
  }
}
