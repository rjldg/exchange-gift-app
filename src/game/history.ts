import { applyAction } from './engine';
import type { Action, GameState } from './types';

export interface History {
  past: GameState[];
  present: GameState;
}

export function startHistory(state: GameState): History {
  return { past: [], present: state };
}

export function record(history: History, action: Action): History {
  const next = applyAction(history.present, action);
  return {
    past: [...history.past, history.present],
    present: next,
  };
}

export function undo(history: History): History {
  if (history.past.length === 0) {
    return history;
  }
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1],
  };
}

export function canUndo(history: History): boolean {
  return history.past.length > 0;
}
