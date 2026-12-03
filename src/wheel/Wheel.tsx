import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLook } from '../looks/LookContext';
import { STEAL_OFF_WHEEL, type LightStyle } from '../looks/looks';
import {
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

// How long one twinkle takes, so each light can start at its own point in the loop.
const TWINKLE_SECONDS: Record<LightStyle, number> = { marquee: 0, sparkle: 1.9, string: 2.4 };

interface Light {
  index: number;
  cx: number;
  cy: number;
  colorIndex: number;
  delay?: string;
}

// Lights go clockwise from 3 o'clock, where the marquee bulbs have always started. String lights
// start at 12 o'clock instead and leave that first spot empty so no bulb sits under the pointer.
function placeLights(style: LightStyle, count: number, radius: number, colorCount: number): Light[] {
  const lights: Light[] = [];
  const start = style === 'string' ? -Math.PI / 2 : 0;
  for (let i = 0; i < count; i++) {
    if (style === 'string' && i === 0) continue;
    const angle = start + (i / count) * 2 * Math.PI;
    const period = TWINKLE_SECONDS[style];
    lights.push({
      index: i,
      cx: Math.round(Math.cos(angle) * radius * 1000) / 1000,
      cy: Math.round(Math.sin(angle) * radius * 1000) / 1000,
      colorIndex: i % colorCount,
      // A fixed scatter (not Math.random) so re-renders don't restart the twinkles.
      delay: period > 0 ? `-${(((i * 37) % 23) / 23) * period}s` : undefined,
    });
  }
  return lights;
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, i) => item === b[i]);

// The position of the one entry taken out of `before` to give `after`, or -1 for any other change.
function removedIndex(before: readonly string[], after: readonly string[]): number {
  if (before.length !== after.length + 1) return -1;
  let i = 0;
  while (i < after.length && before[i] === after[i]) i++;
  for (let j = i; j < after.length; j++) if (before[j + 1] !== after[j]) return -1;
  return i;
}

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
  const look = useLook();
  const settings = variant === 'stealOff' ? STEAL_OFF_WHEEL : look.wheel;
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

  // A slice that just left the wheel shrinks away for a moment before the wheel closes the gap.
  const [knownLabels, setKnownLabels] = useState(labels);
  const [knownSpinId, setKnownSpinId] = useState(spin?.id ?? null);
  const [leaving, setLeaving] = useState<{ labels: string[]; index: number } | null>(null);
  let nextLeaving = leaving;
  if (!sameList(labels, knownLabels)) {
    setKnownLabels(labels);
    const index = removedIndex(knownLabels, labels);
    const popOut = index >= 0 && document.documentElement.dataset.motion !== 'reduced';
    nextLeaving = popOut ? { labels: knownLabels, index } : null;
  }
  if ((spin?.id ?? null) !== knownSpinId) {
    setKnownSpinId(spin?.id ?? null);
    // A new spin must use the wheel as it is now, so a pop-out still playing ends at once.
    nextLeaving = null;
  }
  if (nextLeaving !== leaving) setLeaving(nextLeaving);

  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => setLeaving(null), 400);
    return () => window.clearTimeout(id);
  }, [leaving]);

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

  const { ring, hub, pointer } = settings;
  const lightSettings = settings.lights;
  const lights = useMemo(
    () => placeLights(lightSettings.style, lightSettings.count, lightSettings.radius, lightSettings.colors.length),
    [lightSettings.style, lightSettings.count, lightSettings.radius, lightSettings.colors.length],
  );

  const shownLabels = leaving ? leaving.labels : labels;
  const shownHighlight = leaving ? leaving.index : highlightIndex;
  const n = shownLabels.length;
  const step = n > 0 ? 360 / n : 360;
  const palette = settings.slices;
  const colorIndexes = sliceColorIndexes(n, palette.length);

  const ringGradId = `${uid}-ring`;
  const ringGlowId = `${uid}-glow`;
  const hubGradId = `${uid}-hub`;
  const vignetteId = `${uid}-vig`;
  const lightGradId = (k: number) => `${uid}-light${k}`;
  const hubIcon = variant === 'stealOff' ? 'bang' : variant === 'gifts' ? 'gift' : look.namesIcon;

  return (
    <svg
      className={className ? `wheel-svg ${className}` : 'wheel-svg'}
      viewBox={settings.viewBox}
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
        <linearGradient id={ringGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={ring.stops[0]} />
          <stop offset="55%" stopColor={ring.stops[1]} />
          <stop offset="100%" stopColor={ring.stops[2]} />
        </linearGradient>

        {ring.glow && (
          <radialGradient id={ringGlowId} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={720}>
            <stop offset="69%" stopColor={ring.glow} stopOpacity={0} />
            <stop offset="76%" stopColor={ring.glow} />
            <stop offset="100%" stopColor={ring.glow} stopOpacity={0} />
          </radialGradient>
        )}

        <radialGradient id={hubGradId} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor={hub.stops[0]} />
          <stop offset="100%" stopColor={hub.stops[1]} />
        </radialGradient>

        <radialGradient id={vignetteId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="18%" stopColor="rgba(255,255,255,0.10)" />
          <stop offset="19%" stopColor="rgba(255,255,255,0)" />
          <stop offset="62%" stopColor="rgba(0,0,0,0)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.22)" />
        </radialGradient>

        {lightSettings.colors.map((color, k) =>
          lightSettings.style === 'sparkle' ? (
            // A soft glint: bright core fading out, so the gradient itself is the glow.
            <radialGradient key={k} id={lightGradId(k)} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="white" />
              <stop offset="18%" stopColor="white" />
              <stop offset="30%" stopColor={color} stopOpacity={0.9} />
              <stop offset="70%" stopColor={color} stopOpacity={0} />
            </radialGradient>
          ) : (
            <radialGradient key={k} id={lightGradId(k)} cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="white" />
              {lightSettings.mids?.[k] && (
                <stop offset={lightSettings.mids[k].at} stopColor={lightSettings.mids[k].color} />
              )}
              <stop offset="100%" stopColor={color} />
            </radialGradient>
          ),
        )}
      </defs>

      {ring.glow && (
        <circle className="wheel-glow" cx={0} cy={0} r={720} fill={`url(#${ringGlowId})`} pointerEvents="none" />
      )}

      {/* Outer ring band (r 500 to 548) */}
      <g className="wheel-ring">
        <circle cx={0} cy={0} r={524} fill="none" stroke={`url(#${ringGradId})`} strokeWidth={48} />
        <circle cx={0} cy={0} r={548} fill="none" stroke={ring.outerLine} strokeWidth={3} />
        <circle cx={0} cy={0} r={WHEEL_RADIUS} fill="none" stroke={ring.innerEdge} strokeWidth={6} />
      </g>

      {/* Rotating wheel slices and labels */}
      <g ref={rotatorRef} className="wheel-rotator" transform={`rotate(${rotationRef.current})`}>
        {n === 0 ? (
          <circle cx={0} cy={0} r={WHEEL_RADIUS} fill={settings.empty} />
        ) : (
          shownLabels.map((label, i) => {
            const highlighted = shownHighlight === i;
            const isLeaving = leaving?.index === i;
            const color = palette[colorIndexes[i]];
            const fill = highlighted ? settings.highlight.fill : color.fill;
            const textColor = highlighted ? settings.highlight.text : color.text;
            const baseSize = labelFontSize(label, n);
            const fontSize = highlighted ? baseSize * 1.25 : baseSize;
            const midAngle = (i + 0.5) * step - 90;

            return (
              <g
                key={`${i}-${label}`}
                data-slice=""
                data-highlight={highlighted ? 'true' : 'false'}
                data-leaving={isLeaving ? 'true' : undefined}
                className={isLeaving ? 'wheel-slice--leaving' : undefined}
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

      <g className="wheel-lights">
        {lights.map((light) => (
          <circle
            key={light.index}
            className={`wheel-light wheel-light--${lightSettings.style}${light.index % 2 === 1 ? ' wheel-light--alt' : ''}`}
            cx={light.cx}
            cy={light.cy}
            r={lightSettings.size}
            fill={`url(#${lightGradId(light.colorIndex)})`}
            color={lightSettings.colors[light.colorIndex]}
            style={light.delay ? { animationDelay: light.delay } : undefined}
          />
        ))}
      </g>

      {/* Center hub with SVG icon */}
      <g className="wheel-hub">
        <circle cx={0} cy={0} r={95} fill={`url(#${hubGradId})`} stroke={hub.stroke} strokeWidth={14} />
        {hubIcon === 'star' && (
          <polygon
            data-hub-icon="star"
            points="0,-50 14,-16 50,-16 21,7 31,42 0,21 -31,42 -21,7 -50,-16 -14,-16"
            fill={hub.icon}
          />
        )}
        {hubIcon === 'snowflake' && (
          <g data-hub-icon="snowflake" stroke={hub.icon} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none">
            {[0, 60, 120, 180, 240, 300].map((deg) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <line x1={0} y1={0} x2={0} y2={-52} />
                <polyline points="-15,-42 0,-29 15,-42" />
              </g>
            ))}
          </g>
        )}
        {hubIcon === 'gift' && (
          <g data-hub-icon="gift" fill={hub.icon}>
            <rect x={-38} y={-8} width={76} height={50} rx={6} />
            <rect x={-44} y={-24} width={88} height={18} rx={5} />
            <rect x={-7} y={-24} width={14} height={66} fill={hub.iconAccent} />
            <rect x={-38} y={10} width={76} height={12} fill={hub.iconAccent} />
            <path d="M0,-24 C-14,-48 -36,-44 -30,-28 C-26,-20 -10,-22 0,-24 Z" fill={hub.icon} />
            <path d="M0,-24 C14,-48 36,-44 30,-28 C26,-20 10,-22 0,-24 Z" fill={hub.icon} />
          </g>
        )}
        {hubIcon === 'bang' && (
          <text
            data-hub-icon="bang"
            className="wheel-hub-bang"
            x={0}
            y={4}
            textAnchor="middle"
            dominantBaseline="central"
            fill={hub.icon}
            fontSize={112}
          >
            !
          </text>
        )}
      </g>

      {/* 12 o'clock pointer */}
      <polygon
        className={pointer.glow ? 'wheel-pointer wheel-pointer--glow' : 'wheel-pointer'}
        points="-42,-590 42,-590 0,-478"
        fill={pointer.fill}
        stroke={pointer.stroke}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    </svg>
  );
}
