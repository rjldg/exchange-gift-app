import type { GameState } from '../../game/types';

// Plain text for pasting into a group chat, in gift-number order.
export function formatResults(state: GameState): string {
  const lines = [...state.claims]
    .sort((a, b) => a.gift - b.gift)
    .map((c) => `#${c.gift} ${c.player}${c.stoleFrom ? ` (stole from ${c.stoleFrom})` : ''}`);
  return [`${state.title} - who got what`, ...lines].join('\n');
}
