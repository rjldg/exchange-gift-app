import { SLICE_COLORS, STEAL_OFF_COLORS, type SliceColor } from '../wheel/geometry';

export type LookId = 'cozy' | 'winter' | 'gameshow';

// Order the looks appear in the picker.
export const LOOK_IDS: readonly LookId[] = ['gameshow', 'cozy', 'winter'];
export const DEFAULT_LOOK: LookId = 'gameshow';

export type LightStyle = 'sparkle' | 'string' | 'marquee';

export interface WheelLook {
  viewBox: string;
  ring: { stops: readonly [string, string, string]; innerEdge: string; outerLine: string; glow?: string };
  lights: {
    style: LightStyle;
    count: number;
    radius: number;
    size: number;
    colors: readonly string[];
    // Optional extra shade between the white centre and each colour, matched to colors by position.
    mids?: readonly { at: string; color: string }[];
  };
  hub: { stops: readonly [string, string]; stroke: string; icon: string; iconAccent: string };
  pointer: { fill: string; stroke: string; glow: boolean };
  slices: readonly SliceColor[];
  highlight: SliceColor;
  empty: string;
}

export interface Look {
  id: LookId;
  name: string;
  swatch: readonly [string, string, string];
  wheel: WheelLook;
  confetti: readonly string[];
  sparkles: readonly string[];
  stampText: string;
  uppercaseNames: boolean;
  namesIcon: 'star' | 'snowflake';
  // The phone browser bar's colour (<meta name="theme-color">).
  themeColor: string;
}

export const LOOKS: Readonly<Record<LookId, Look>> = {
  // Today's look, unchanged apart from its backdrop.
  gameshow: {
    id: 'gameshow',
    name: 'Game Show Stage',
    swatch: ['#a3182b', '#ffd84d', '#5e0b17'],
    wheel: {
      viewBox: '-560 -600 1120 1160',
      ring: { stops: ['#ffe38a', '#d59a1a', '#a86b08'], innerEdge: '#7a4a00', outerLine: 'rgba(255,255,255,0.35)' },
      lights: {
        style: 'marquee',
        count: 28,
        radius: 524,
        size: 11,
        colors: ['#ffb300'],
        mids: [{ at: '45%', color: '#ffe9a8' }],
      },
      hub: { stops: ['#ff5a6a', '#b0122a'], stroke: '#f4c430', icon: '#ffd84d', iconAccent: '#b0122a' },
      pointer: { fill: '#ffd84d', stroke: '#7a4a00', glow: false },
      slices: SLICE_COLORS,
      highlight: { fill: '#ffffff', text: '#c5102a' },
      empty: '#3a0a12',
    },
    confetti: ['#ffd84d', '#e63946', '#1d9a6c', '#ffffff'],
    sparkles: ['#ffd84d', '#ffffff'],
    stampText: 'STOLEN!',
    uppercaseNames: true,
    namesIcon: 'star',
    themeColor: '#5e0b17',
  },
  cozy: {
    id: 'cozy',
    name: 'Cozy Classic',
    swatch: ['#1f6046', '#e8c15a', '#b3202a'],
    wheel: {
      viewBox: '-560 -600 1120 1160',
      ring: { stops: ['#e9c766', '#d4a73a', '#8a6a1c'], innerEdge: '#8a6a1c', outerLine: 'rgba(255,240,200,0.35)' },
      lights: { style: 'sparkle', count: 14, radius: 524, size: 22, colors: ['#ffd36b'] },
      hub: { stops: ['#fff8e8', '#e9d8b0'], stroke: '#d4a73a', icon: '#c9962c', iconAccent: '#b3202a' },
      pointer: { fill: '#e8c15a', stroke: '#8a6a1c', glow: false },
      slices: [
        { fill: '#b3202a', text: '#fff6e6' },
        { fill: '#f3e9d2', text: '#7a1219' },
        { fill: '#1f6b47', text: '#fff6e6' },
        { fill: '#d4a73a', text: '#3a2805' },
      ],
      highlight: { fill: '#fff6e6', text: '#b3202a' },
      empty: '#0f3828',
    },
    confetti: ['#d4a73a', '#b3202a', '#1f6b47', '#fff6e6'],
    sparkles: ['#fff3c4', '#e8c15a'],
    stampText: 'Stolen!',
    uppercaseNames: false,
    namesIcon: 'star',
    themeColor: '#0f3828',
  },
  winter: {
    id: 'winter',
    name: 'Winter Night Lights',
    swatch: ['#0d1846', '#ffd166', '#2ec4b6'],
    wheel: {
      // Wider than the others to fit the string-light bulbs outside the ring.
      viewBox: '-610 -650 1220 1260',
      ring: {
        stops: ['#ffffff', '#eef4ff', '#9db7ff'],
        innerEdge: '#9db7ff',
        outerLine: 'rgba(157,183,255,0.6)',
        glow: 'rgba(130,170,255,0.55)',
      },
      lights: { style: 'string', count: 22, radius: 576, size: 15, colors: ['#ff4d6d', '#ffbe0b', '#2ec4b6', '#4361ee', '#9b5de5'] },
      hub: { stops: ['#ffffff', '#dfe8ff'], stroke: '#9db7ff', icon: '#4361ee', iconAccent: '#ff4d6d' },
      pointer: { fill: '#ffffff', stroke: '#9db7ff', glow: true },
      slices: [
        { fill: '#ff4d6d', text: '#ffffff' },
        { fill: '#2ec4b6', text: '#04211e' },
        { fill: '#4361ee', text: '#ffffff' },
        { fill: '#ffbe0b', text: '#2b1d00' },
        { fill: '#9b5de5', text: '#ffffff' },
      ],
      highlight: { fill: '#ffffff', text: '#4361ee' },
      empty: '#0d1846',
    },
    confetti: ['#ff4d6d', '#2ec4b6', '#4361ee', '#ffbe0b', '#9b5de5', '#ffffff'],
    sparkles: ['#ffffff', '#bcd4ff'],
    stampText: 'STOLEN!',
    uppercaseNames: false,
    namesIcon: 'snowflake',
    themeColor: '#0d1846',
  },
};

// The steal-off is the alarm moment, so its wheel looks the same in every look.
export const STEAL_OFF_WHEEL: WheelLook = {
  viewBox: '-560 -600 1120 1160',
  ring: { stops: ['#ffffff', '#c4c6d2', '#7d7f8c'], innerEdge: '#4a4c56', outerLine: 'rgba(255,255,255,0.35)' },
  lights: {
    style: 'marquee',
    count: 28,
    radius: 524,
    size: 11,
    colors: ['#e0102a', '#cfd3e6'],
    mids: [
      { at: '45%', color: '#ff8a95' },
      { at: '60%', color: '#f2f2ff' },
    ],
  },
  hub: { stops: ['#ff5a6a', '#b0122a'], stroke: '#f4c430', icon: '#ffd84d', iconAccent: '#b0122a' },
  pointer: { fill: '#ffd84d', stroke: '#7a4a00', glow: false },
  slices: STEAL_OFF_COLORS,
  highlight: { fill: '#ffffff', text: '#c5102a' },
  empty: '#3a0a12',
};

export function isLookId(value: unknown): value is LookId {
  return typeof value === 'string' && (LOOK_IDS as readonly string[]).includes(value);
}

export function displayName(look: Look, name: string): string {
  return look.uppercaseNames ? name.toLocaleUpperCase() : name;
}
