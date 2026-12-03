import { checkNewName, nameKey } from './names';
import type { RandomIndex } from './random';
import { GameRuleError, type Action, type GameState } from './types';

export const DEFAULT_TITLE = 'Exchange Gift';
export const MAX_TITLE_LENGTH = 40;

// With a shuffle, the names wheel's slice order is mixed (Fisher-Yates) so an alphabetical list
// doesn't look alphabetical; the players list keeps join order and the gift wheel stays 1, 2, 3...
export function createGame(title: string, players: readonly string[], shuffle?: RandomIndex): GameState {
  const trimmedTitle = title.trim();
  const cleanTitle = (trimmedTitle || DEFAULT_TITLE).slice(0, MAX_TITLE_LENGTH);

  const normalizedPlayers: string[] = [];
  for (const raw of players) {
    const check = checkNewName(raw, normalizedPlayers);
    if (!check.ok) {
      throw new GameRuleError(check.reason);
    }
    normalizedPlayers.push(check.name);
  }

  if (normalizedPlayers.length < 2) {
    throw new GameRuleError('At least 2 players are needed to start.');
  }

  const namesWheel = [...normalizedPlayers];
  if (shuffle) {
    for (let i = namesWheel.length - 1; i > 0; i--) {
      const j = shuffle(i + 1);
      [namesWheel[i], namesWheel[j]] = [namesWheel[j], namesWheel[i]];
    }
  }

  const giftWheel = Array.from({ length: normalizedPlayers.length }, (_, i) => i + 1);
  const state: GameState = {
    title: cleanTitle,
    players: normalizedPlayers,
    namesWheel,
    giftWheel,
    claims: [],
    nextGift: normalizedPlayers.length + 1,
    phase: { kind: 'pickName' },
  };
  assertInvariants(state);
  return state;
}

export function eligibleStealers(state: GameState): string[] {
  return state.phase.kind === 'stealWindow' ? [...state.namesWheel] : [];
}

function performSteal(state: GameState, victim: string, gift: number, stealer: string): GameState {
  const namesWheel = state.namesWheel.filter((n) => n !== stealer);
  const claims = [
    ...state.claims.filter((c) => !(c.player === victim && c.gift === gift)),
    { player: stealer, gift, stoleFrom: victim },
  ];
  return {
    ...state,
    namesWheel,
    claims,
    phase: { kind: 'pickGift', player: victim, stolen: { by: stealer, gift } },
  };
}

export function applyAction(state: GameState, action: Action): GameState {
  let next: GameState;

  switch (action.type) {
    case 'addPlayer': {
      if (state.phase.kind === 'over') {
        throw new GameRuleError('Cannot add a player after the game is over.');
      }
      const check = checkNewName(action.name, state.players);
      if (!check.ok) {
        throw new GameRuleError(check.reason);
      }
      next = {
        ...state,
        players: [...state.players, check.name],
        namesWheel: [...state.namesWheel, check.name],
        giftWheel: [...state.giftWheel, state.nextGift],
        nextGift: state.nextGift + 1,
      };
      break;
    }

    case 'nameLanded': {
      if (state.phase.kind !== 'pickName') {
        throw new GameRuleError(`Cannot land a name during phase "${state.phase.kind}".`);
      }
      if (!state.namesWheel.includes(action.name)) {
        throw new GameRuleError(`"${action.name}" is not on the names wheel.`);
      }
      next = {
        ...state,
        namesWheel: state.namesWheel.filter((n) => n !== action.name),
        phase: { kind: 'pickGift', player: action.name },
      };
      break;
    }

    case 'giftLanded': {
      if (state.phase.kind !== 'pickGift') {
        throw new GameRuleError(`Cannot land a gift during phase "${state.phase.kind}".`);
      }
      if (!state.giftWheel.includes(action.gift)) {
        throw new GameRuleError(`Gift #${action.gift} is not on the gift wheel.`);
      }
      next = {
        ...state,
        giftWheel: state.giftWheel.filter((g) => g !== action.gift),
        claims: [...state.claims, { player: state.phase.player, gift: action.gift }],
        phase: { kind: 'stealWindow', player: state.phase.player, gift: action.gift },
      };
      break;
    }

    case 'noSteal': {
      if (state.phase.kind !== 'stealWindow') {
        throw new GameRuleError(`Cannot end the steal window during phase "${state.phase.kind}".`);
      }
      next = {
        ...state,
        phase: state.namesWheel.length === 0 ? { kind: 'over' } : { kind: 'pickName' },
      };
      break;
    }

    case 'steal': {
      if (state.phase.kind !== 'stealWindow') {
        throw new GameRuleError(`Cannot steal during phase "${state.phase.kind}".`);
      }
      if (action.stealers.length === 0) {
        throw new GameRuleError('Pick at least one person who shouted to steal.');
      }
      const seenKeys = new Set<string>();
      for (const s of action.stealers) {
        const key = nameKey(s);
        if (seenKeys.has(key)) {
          throw new GameRuleError(`"${s}" is listed more than once as a stealer.`);
        }
        seenKeys.add(key);
        if (!state.namesWheel.includes(s)) {
          throw new GameRuleError(`"${s}" is not eligible to steal.`);
        }
      }
      if (action.stealers.length === 1) {
        next = performSteal(state, state.phase.player, state.phase.gift, action.stealers[0]);
      } else {
        next = {
          ...state,
          phase: {
            kind: 'stealOff',
            player: state.phase.player,
            gift: state.phase.gift,
            contenders: [...action.stealers],
          },
        };
      }
      break;
    }

    case 'stealOffLanded': {
      if (state.phase.kind !== 'stealOff') {
        throw new GameRuleError(`Cannot resolve a steal-off during phase "${state.phase.kind}".`);
      }
      if (!state.phase.contenders.includes(action.winner)) {
        throw new GameRuleError(`"${action.winner}" is not in the steal-off.`);
      }
      next = performSteal(state, state.phase.player, state.phase.gift, action.winner);
      break;
    }
  }

  assertInvariants(next);
  return next;
}

export function assertInvariants(state: GameState): void {
  if (state.players.length < 2) {
    throw new GameRuleError('Game must have at least 2 players.');
  }

  const playerSet = new Set<string>();
  const playerKeySet = new Set<string>();
  for (const p of state.players) {
    const key = nameKey(p);
    if (!key) {
      throw new GameRuleError('Player name cannot be empty.');
    }
    if (playerKeySet.has(key)) {
      throw new GameRuleError(`Duplicate player "${p}" found in game state.`);
    }
    playerKeySet.add(key);
    playerSet.add(p);
  }

  if (state.nextGift !== state.players.length + 1) {
    throw new GameRuleError(
      `nextGift (${state.nextGift}) does not match players.length + 1 (${state.players.length + 1}).`,
    );
  }

  const namesWheelSet = new Set<string>();
  for (const n of state.namesWheel) {
    if (!playerSet.has(n)) {
      throw new GameRuleError(`"${n}" on the names wheel is not a player.`);
    }
    if (namesWheelSet.has(n)) {
      throw new GameRuleError(`Duplicate name "${n}" on the names wheel.`);
    }
    namesWheelSet.add(n);
  }

  const totalGifts = state.nextGift - 1;
  const giftCounts = new Map<number, number>();
  for (const g of state.giftWheel) {
    if (!Number.isInteger(g) || g < 1 || g > totalGifts) {
      throw new GameRuleError(`Gift #${g} on the gift wheel is out of range 1..${totalGifts}.`);
    }
    giftCounts.set(g, (giftCounts.get(g) ?? 0) + 1);
  }

  const claimedPlayers = new Set<string>();
  for (const c of state.claims) {
    if (!playerSet.has(c.player)) {
      throw new GameRuleError(`Claimed player "${c.player}" is not in players.`);
    }
    if (claimedPlayers.has(c.player)) {
      throw new GameRuleError(`Player "${c.player}" holds more than one gift.`);
    }
    claimedPlayers.add(c.player);

    if (!Number.isInteger(c.gift) || c.gift < 1 || c.gift > totalGifts) {
      throw new GameRuleError(`Claimed gift #${c.gift} is out of range 1..${totalGifts}.`);
    }
    giftCounts.set(c.gift, (giftCounts.get(c.gift) ?? 0) + 1);
  }

  for (let g = 1; g <= totalGifts; g++) {
    const count = giftCounts.get(g) ?? 0;
    if (count !== 1) {
      throw new GameRuleError(
        count === 0
          ? `Gift #${g} is missing from both the gift wheel and claims.`
          : `Gift #${g} appears ${count} times across the gift wheel and claims.`,
      );
    }
  }

  const playersWithoutClaim = new Set<string>(
    state.players.filter((p) => !claimedPlayers.has(p)),
  );

  const expectedGiftless = new Set<string>(namesWheelSet);
  if (state.phase.kind === 'pickGift') {
    if (!playerSet.has(state.phase.player)) {
      throw new GameRuleError(`Current player "${state.phase.player}" is not in players.`);
    }
    if (claimedPlayers.has(state.phase.player)) {
      throw new GameRuleError(`Current player "${state.phase.player}" already holds a gift.`);
    }
    if (namesWheelSet.has(state.phase.player)) {
      throw new GameRuleError(`Current player "${state.phase.player}" is still on the names wheel.`);
    }
    expectedGiftless.add(state.phase.player);
  }

  if (
    playersWithoutClaim.size !== expectedGiftless.size ||
    [...playersWithoutClaim].some((p) => !expectedGiftless.has(p))
  ) {
    throw new GameRuleError(
      'Players without a gift do not match the names wheel plus the current player.',
    );
  }

  if (state.giftWheel.length !== playersWithoutClaim.size) {
    throw new GameRuleError(
      `Gifts left on the wheel (${state.giftWheel.length}) does not equal players without a gift (${playersWithoutClaim.size}).`,
    );
  }

  if (state.phase.kind === 'pickName' && state.namesWheel.length === 0) {
    throw new GameRuleError('Cannot be in pickName phase with an empty names wheel.');
  }

  if (state.phase.kind === 'stealWindow' || state.phase.kind === 'stealOff') {
    const { player, gift } = state.phase;
    const hasClaim = state.claims.some((c) => c.player === player && c.gift === gift);
    if (!hasClaim) {
      throw new GameRuleError(
        `Phase "${state.phase.kind}" references claim (${player}, #${gift}) which does not exist.`,
      );
    }
  }

  if (state.phase.kind === 'stealOff') {
    const { contenders } = state.phase;
    if (contenders.length < 2) {
      throw new GameRuleError('A steal-off requires at least 2 contenders.');
    }
    const seenContenders = new Set<string>();
    for (const c of contenders) {
      if (seenContenders.has(c)) {
        throw new GameRuleError(`Duplicate contender "${c}" in steal-off.`);
      }
      seenContenders.add(c);
      if (!namesWheelSet.has(c)) {
        throw new GameRuleError(`Steal-off contender "${c}" is not on the names wheel.`);
      }
    }
  }

  if (state.phase.kind === 'over') {
    if (state.namesWheel.length !== 0 || state.giftWheel.length !== 0) {
      throw new GameRuleError('Game cannot be over while names or gifts remain on the wheels.');
    }
  }
}
