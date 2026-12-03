export interface Claim {
  player: string;
  gift: number;
  stoleFrom?: string;
}

export type Phase =
  | { kind: 'pickName' }
  | { kind: 'pickGift'; player: string; stolen?: { by: string; gift: number } }
  | { kind: 'stealWindow'; player: string; gift: number }
  | { kind: 'stealOff'; player: string; gift: number; contenders: string[] }
  | { kind: 'over' };

export interface GameState {
  title: string;
  players: string[];
  namesWheel: string[];
  giftWheel: number[];
  claims: Claim[];
  nextGift: number;
  phase: Phase;
}

export type Action =
  | { type: 'nameLanded'; name: string }
  | { type: 'giftLanded'; gift: number }
  | { type: 'noSteal' }
  | { type: 'steal'; stealers: string[] }
  | { type: 'stealOffLanded'; winner: string }
  | { type: 'addPlayer'; name: string };

export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameRuleError';
  }
}
