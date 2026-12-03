export const WHEEL_RADIUS = 500;

export interface SliceColor {
  fill: string;
  text: string;
}

export const SLICE_COLORS: readonly SliceColor[] = [
  { fill: '#e63946', text: '#ffffff' },
  { fill: '#fff4e0', text: '#b0122a' },
  { fill: '#1d9a6c', text: '#ffffff' },
  { fill: '#f4c430', text: '#4a2a00' },
  { fill: '#1e6fd9', text: '#ffffff' },
];

export const STEAL_OFF_COLORS: readonly SliceColor[] = [
  { fill: '#e63946', text: '#ffffff' },
  { fill: '#fff4e0', text: '#b0122a' },
  { fill: '#1d1d1f', text: '#ffd84d' },
  { fill: '#f4c430', text: '#4a2a00' },
];

function mod(x: number, m: number): number {
  return ((x % m) + m) % m;
}

function fmt(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function sliceColorIndexes(n: number, paletteSize: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const idx = i % paletteSize;
    return n > 1 && i === n - 1 && idx === 0 ? Math.min(1, paletteSize - 1) : idx;
  });
}

export function indexAtPointer(rotation: number, n: number): number {
  if (n <= 1) return 0;
  const angle = mod(-rotation, 360);
  return Math.min(n - 1, Math.floor((angle / 360) * n));
}

export function targetRotation(
  current: number,
  index: number,
  n: number,
  opts: { turns: number; offset: number },
): number {
  const a = (index + opts.offset) * (360 / n);
  return current - mod(current, 360) + 360 * opts.turns + mod(-a, 360);
}

export function labelFontSize(label: string, n: number): number {
  const arcLimit = n === 1 ? 140 : ((2 * Math.PI * 0.7 * WHEEL_RADIUS) / n) * 0.5;
  const lengthLimit = WHEEL_RADIUS / Math.max(label.length, 3);
  return Math.max(14, Math.min(140, arcLimit, lengthLimit));
}

export function slicePath(i: number, n: number): string {
  if (n === 1) {
    return `M 0 -${WHEEL_RADIUS} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 1 1 0 ${WHEEL_RADIUS} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 1 1 0 -${WHEEL_RADIUS} Z`;
  }
  const step = (2 * Math.PI) / n;
  const t1 = i * step;
  const t2 = (i + 1) * step;
  const x1 = fmt(WHEEL_RADIUS * Math.sin(t1));
  const y1 = fmt(-WHEEL_RADIUS * Math.cos(t1));
  const x2 = fmt(WHEEL_RADIUS * Math.sin(t2));
  const y2 = fmt(-WHEEL_RADIUS * Math.cos(t2));
  const large = t2 - t1 > Math.PI ? 1 : 0;
  return `M 0 0 L ${x1} ${y1} A ${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 ${large} 1 ${x2} ${y2} Z`;
}
