import { describe, it, expect } from 'vitest';
import { LOOKS, LOOK_IDS, DEFAULT_LOOK, STEAL_OFF_WHEEL, isLookId, displayName } from './looks';
import { STEAL_OFF_COLORS } from '../wheel/geometry';

describe('looks', () => {
  it('has exactly the three looks, game show first and default', () => {
    expect(LOOK_IDS).toEqual(['gameshow', 'cozy', 'winter']);
    expect(DEFAULT_LOOK).toBe('gameshow');
    expect(LOOK_IDS.map((id) => LOOKS[id].name)).toEqual(['Game Show Stage', 'Cozy Classic', 'Winter Night Lights']);
  });

  it('gives every look a complete wheel and colours', () => {
    for (const id of LOOK_IDS) {
      const l = LOOKS[id];
      expect(l.id).toBe(id);
      expect(l.wheel.slices.length).toBeGreaterThanOrEqual(3);
      expect(l.wheel.lights.count).toBeGreaterThan(0);
      expect(l.confetti.length).toBeGreaterThanOrEqual(3);
      expect(l.sparkles.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('keeps the steal-off wheel silver with red and white lights', () => {
    expect(STEAL_OFF_WHEEL.ring.stops[0]).toBe('#ffffff');
    expect(STEAL_OFF_WHEEL.lights.colors).toEqual(['#e0102a', '#cfd3e6']);
    expect(STEAL_OFF_WHEEL.slices).toBe(STEAL_OFF_COLORS);
  });

  it('recognises look ids', () => {
    expect(isLookId('cozy')).toBe(true);
    expect(isLookId('Cozy')).toBe(false);
    expect(isLookId(null)).toBe(false);
  });

  it("shows names in the look's case", () => {
    expect(displayName(LOOKS.gameshow, 'Ana')).toBe('ANA');
    expect(displayName(LOOKS.cozy, 'Ana')).toBe('Ana');
  });
});
