import { useEffect, useId, useRef } from 'react';
import {
  SLICE_COLORS,
  STEAL_OFF_COLORS,
  WHEEL_RADIUS,
  indexAtPointer,
  labelFontSize,
  sliceColorIndexes,
  slicePath,
  targetRotation,
} from './geometry';
import { SPIN_TURNS, animateSpin } from './spin';
import './Wheel.css';

export type WheelVariant = 'names' | 'gifts' | 'stealOff';

export interface SpinRequest {
  id: number;
  index: number;
  durationMs: number;
}

export interface WheelProps {
  labels: string[];
  variant: WheelVariant;
  lit: boolean;
  highlightIndex?: number;
  spin?: SpinRequest | null;
  onLanded?: (index: number) => void;
  onTick?: () => void;
  className?: string;
}

const BULB_COUNT = 28;
const BULB_RING_RADIUS = 524;
const BULB_RADIUS = 11;

const BULBS = Array.from({ length: BULB_COUNT }, (_, i) => {
  const angle = (i / BULB_COUNT) * 2 * Math.PI;
  return {
    index: i,
    cx: Math.round(Math.cos(angle) * BULB_RING_RADIUS * 1000) / 1000,
    cy: Math.round(Math.sin(angle) * BULB_RING_RADIUS * 1000) / 1000,
    alt: i % 2 === 1,
  };
});

export function Wheel({
  labels,
  variant,
  lit,
  highlightIndex,
  spin,
  onLanded,
  onTick,
  className,
}: WheelProps) {
  const uid = useId().replace(/:/g, '');
  const rotatorRef = useRef<SVGGElement | null>(null);
  const rotationRef = useRef<number>(0);
  const completedSpinIdRef = useRef<number | null>(null);

  const labelsCountRef = useRef(labels.length);
  labelsCountRef.current = labels.length;

  const onLandedRef = useRef(onLanded);
  onLandedRef.current = onLanded;

  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;

  // When reloading or entering a highlighted state without an active spin,
  // align the highlighted slice under the 12 o'clock pointer if it isn't already there.
  useEffect(() => {
    if (spin) return;
    const n = labels.length;
    if (highlightIndex === undefined || highlightIndex < 0 || highlightIndex >= n || n <= 0) {
      return;
    }
    if (indexAtPointer(rotationRef.current, n) !== highlightIndex) {
      const aligned = -((highlightIndex + 0.5) * (360 / n));
      rotationRef.current = aligned;
      rotatorRef.current?.setAttribute('transform', `rotate(${aligned})`);
    }
  }, [highlightIndex, labels.length, spin]);

  const spinId = spin?.id ?? null;
  const spinIndex = spin?.index ?? 0;
  const spinDurationMs = spin?.durationMs ?? 0;

  useEffect(() => {
    if (spinId === null) return;
    if (completedSpinIdRef.current === spinId) return;

    const n = labelsCountRef.current;
    if (n <= 0) return;

    const from = rotationRef.current;
    const offset = 0.2 + Math.random() * 0.6;
    const to = targetRotation(from, spinIndex, n, { turns: SPIN_TURNS, offset });
    let lastIndex = indexAtPointer(from, n);

    const cancel = animateSpin({
      from,
      to,
      durationMs: spinDurationMs,
      onFrame(deg) {
        rotationRef.current = deg;
        rotatorRef.current?.setAttribute('transform', `rotate(${deg})`);
        const currentIdx = indexAtPointer(deg, n);
        if (currentIdx !== lastIndex) {
          lastIndex = currentIdx;
          onTickRef.current?.();
        }
      },
      onDone() {
        completedSpinIdRef.current = spinId;
        onLandedRef.current?.(spinIndex);
      },
    });

    return () => {
      cancel();
    };
  }, [spinId, spinIndex, spinDurationMs]);

  const n = labels.length;
  const step = n > 0 ? 360 / n : 360;
  const palette = variant === 'stealOff' ? STEAL_OFF_COLORS : SLICE_COLORS;
  const colorIndexes = sliceColorIndexes(n, palette.length);

  const ringGradId = `${uid}-ring`;
  const hubGradId = `${uid}-hub`;
  const vignetteId = `${uid}-vig`;
  const bulbGoldId = `${uid}-bgold`;
  const bulbRedId = `${uid}-bred`;
  const bulbWhiteId = `${uid}-bwhite`;

  return (
    <svg
      className={className ? `wheel-svg ${className}` : 'wheel-svg'}
      viewBox="-560 -600 1120 1160"
      data-wheel={variant}
      data-lit={lit ? 'true' : 'false'}
      role="img"
      aria-label={
        variant === 'names'
          ? 'Names wheel'
          : variant === 'gifts'
            ? 'Gift wheel'
            : 'Steal-off wheel'
      }
    >
      <defs>
        {variant === 'stealOff' ? (
          <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#c4c6d2" />
            <stop offset="100%" stopColor="#7d7f8c" />
          </linearGradient>
        ) : (
          <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffe38a" />
            <stop offset="55%" stopColor="#d59a1a" />
            <stop offset="100%" stopColor="#a86b08" />
          </linearGradient>
        )}

        <radialGradient id={hubGradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ff5a6a" />
          <stop offset="100%" stopColor="#b0122a" />
        </radialGradient>

        <radialGradient id={vignetteId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="18%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="19%" stopColor="rgba(255,255,255,0)" />
          <stop offset="62%" stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.22)" />
        </radialGradient>

        <radialGradient id={bulbGoldId} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#ffe9a8" />
          <stop offset="100%" stopColor="#ffb300" />
        </radialGradient>

        <radialGradient id={bulbRedId} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#ff8a95" />
          <stop offset="100%" stopColor="#e0102a" />
        </radialGradient>

        <radialGradient id={bulbWhiteId} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#f2f2ff" />
          <stop offset="100%" stopColor="#cfd3e6" />
        </radialGradient>
      </defs>

      {/* Outer gold/silver ring band (r 500 to 548) */}
      <g className="wheel-ring">
        <circle
          cx={0}
          cy={0}
          r={524}
          fill="none"
          stroke={`url(#${ringGradId})`}
          strokeWidth={48}
        />
        <circle
          cx={0}
          cy={0}
          r={548}
          fill="none"
          stroke="rgba(255,255,255,0.35)"
          strokeWidth={3}
        />
        <circle
          cx={0}
          cy={0}
          r={WHEEL_RADIUS}
          fill="none"
          stroke={variant === 'stealOff' ? '#4a4c56' : '#7a4a00'}
          strokeWidth={6}
        />
      </g>

      {/* Rotating wheel slices and labels */}
      <g ref={rotatorRef} className="wheel-rotator" transform={`rotate(${rotationRef.current})`}>
        {n === 0 ? (
          <circle cx={0} cy={0} r={WHEEL_RADIUS} fill="#3a0a12" />
        ) : (
          labels.map((label, i) => {
            const highlighted = highlightIndex === i;
            const color = palette[colorIndexes[i]];
            const fill = highlighted ? '#ffffff' : color.fill;
            const textColor = highlighted ? '#c5102a' : color.text;
            const baseSize = labelFontSize(label, n);
            const fontSize = highlighted ? baseSize * 1.25 : baseSize;
            const midAngle = (i + 0.5) * step - 90;

            return (
              <g
                key={`${i}-${label}`}
                data-slice=""
                data-highlight={highlighted ? 'true' : 'false'}
              >
                <path
                  d={slicePath(i, n)}
                  fill={fill}
                  stroke="rgba(0,0,0,0.14)"
                  strokeWidth={2}
                />
                <text
                  data-testid="wheel-label"
                  className="wheel-label"
                  x={455}
                  y={0}
                  textAnchor="end"
                  dominantBaseline="central"
                  transform={`rotate(${midAngle})`}
                  fill={textColor}
                  fontSize={fontSize}
                >
                  {label}
                </text>
              </g>
            );
          })
        )}
      </g>

      {/* Subtle depth shading over slices */}
      <circle cx={0} cy={0} r={WHEEL_RADIUS} fill={`url(#${vignetteId})`} pointerEvents="none" />

      {/* 28 marquee bulbs around the ring */}
      <g className="wheel-bulbs">
        {BULBS.map((bulb) => {
          const isStealOff = variant === 'stealOff';
          const fill = isStealOff
            ? bulb.alt
              ? `url(#${bulbWhiteId})`
              : `url(#${bulbRedId})`
            : `url(#${bulbGoldId})`;
          const cls = [
            'wheel-bulb',
            bulb.alt ? 'wheel-bulb--alt' : '',
            isStealOff ? (bulb.alt ? 'wheel-bulb--white' : 'wheel-bulb--red') : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <circle
              key={bulb.index}
              className={cls}
              cx={bulb.cx}
              cy={bulb.cy}
              r={BULB_RADIUS}
              fill={fill}
            />
          );
        })}
      </g>

      {/* Center hub with SVG icon */}
      <g className="wheel-hub">
        <circle
          cx={0}
          cy={0}
          r={95}
          fill={`url(#${hubGradId})`}
          stroke="#f4c430"
          strokeWidth={14}
        />
        {variant === 'names' && (
          <polygon
            points="0,-50 14,-16 50,-16 21,7 31,42 0,21 -31,42 -21,7 -50,-16 -14,-16"
            fill="#ffd84d"
          />
        )}
        {variant === 'gifts' && (
          <g fill="#ffd84d">
            <rect x={-38} y={-8} width={76} height={50} rx={6} />
            <rect x={-44} y={-24} width={88} height={18} rx={5} />
            <rect x={-7} y={-24} width={14} height={66} fill="#b0122a" />
            <rect x={-38} y={10} width={76} height={12} fill="#b0122a" />
            <path
              d="M0,-24 C-14,-48 -36,-44 -30,-28 C-26,-20 -10,-22 0,-24 Z"
              fill="#ffd84d"
            />
            <path
              d="M0,-24 C14,-48 36,-44 30,-28 C26,-20 10,-22 0,-24 Z"
              fill="#ffd84d"
            />
          </g>
        )}
        {variant === 'stealOff' && (
          <text
            className="wheel-hub-bang"
            x={0}
            y={4}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#ffd84d"
            fontSize={112}
          >
            !
          </text>
        )}
      </g>

      {/* 12 o'clock gold pointer */}
      <polygon
        className="wheel-pointer"
        points="-42,-590 42,-590 0,-478"
        fill="#ffd84d"
        stroke="#7a4a00"
        strokeWidth={4}
        strokeLinejoin="round"
      />
    </svg>
  );
}
