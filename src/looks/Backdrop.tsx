import { useState, type CSSProperties } from 'react';
import { useLook } from './LookContext';
import './backdrops.css';

// React accepts custom properties in style objects; TypeScript's CSSProperties just doesn't list them.
type Style = CSSProperties & Record<`--${string}`, string | number>;

interface Bokeh {
  size: number;
  left: number;
  top: number;
  seconds: number;
  dx: number;
  dy: number;
  opacity: number;
}

// Fairy lights get their size, place and drift once per mount, so they don't jump around on re-render.
function makeBokeh(): Bokeh[] {
  return Array.from({ length: 11 }, () => ({
    size: 4 + Math.random() * 9,
    left: Math.random() * 100,
    top: Math.random() * 100,
    seconds: 12 + Math.random() * 12,
    dx: (Math.random() - 0.5) * 10,
    dy: -4 - Math.random() * 8,
    opacity: 0.35 + Math.random() * 0.4,
  }));
}

// The string lights hang in two swags across a 100 x 9 box; this is how low the wire sits at x.
const sag = (x: number) => 1 + 3.4 * Math.sin(Math.PI * ((x % 50) / 50));
const WIRE_POINTS = Array.from({ length: 201 }, (_, i) => i / 2)
  .map((x) => `${x},${sag(x).toFixed(2)}`)
  .join(' ');
const BULB_XS = Array.from({ length: 24 }, (_, k) => 2.5 + k * 4.2);

function CozyLayers() {
  const [bokeh] = useState(makeBokeh);
  return (
    <>
      <div className="bd-layer bd-far">
        {bokeh.map((b, i) => (
          <span
            key={i}
            className="bd-bokeh"
            style={
              {
                width: `${b.size}cqw`,
                height: `${b.size}cqw`,
                left: `${b.left}%`,
                top: `${b.top}%`,
                opacity: b.opacity,
                '--d': `${b.seconds}s`,
                '--dx': `${b.dx}cqw`,
                '--dy': `${b.dy}cqw`,
              } as Style
            }
          />
        ))}
      </div>
      <div className="bd-layer bd-mid">
        <div className="bd-snow bd-snow--far" />
      </div>
      <div className="bd-layer bd-near">
        <div className="bd-snow bd-snow--near" />
      </div>
    </>
  );
}

function WinterLayers({ colors }: { colors: readonly string[] }) {
  return (
    <>
      <div className="bd-layer bd-far">
        <div className="bd-stars" />
        <div className="bd-aurora bd-aurora--1" />
        <div className="bd-aurora bd-aurora--2" />
      </div>
      <div className="bd-layer bd-mid">
        <div className="bd-hill" />
        <div className="bd-snow bd-snow--far" />
      </div>
      <div className="bd-layer bd-near">
        <div className="bd-snow bd-snow--near" />
        <div className="bd-string">
          <svg className="bd-string-wire" viewBox="0 0 100 9" preserveAspectRatio="none">
            <polyline points={WIRE_POINTS} />
          </svg>
          {BULB_XS.map((x, k) => (
            <span
              key={k}
              className="bd-string-bulb"
              style={
                {
                  left: `${x}%`,
                  top: `${((sag(x) + 0.1) / 9) * 100}%`,
                  // A fixed scatter so the bulbs twinkle out of step without restarting on re-render.
                  animationDelay: `-${(((k * 37) % 23) / 23) * 2.4}s`,
                  '--c': colors[k % colors.length],
                } as Style
              }
            />
          ))}
        </div>
      </div>
    </>
  );
}

function GameShowLayers() {
  return (
    <>
      <div className="bd-layer bd-far">
        <div className="bd-led-base" />
        <div className="bd-led-wave" />
      </div>
      <div className="bd-layer bd-mid">
        <div className="bd-rays" />
        <div className="bd-beam bd-beam--left" />
        <div className="bd-beam bd-beam--right" />
      </div>
      <div className="bd-layer bd-near">
        <div className="bd-floor" />
        <div className="bd-siren bd-siren--left" />
        <div className="bd-siren bd-siren--right" />
      </div>
    </>
  );
}

export function Backdrop() {
  const look = useLook();
  return (
    <div className="backdrop" data-backdrop={look.id} aria-hidden="true">
      {look.id === 'cozy' && <CozyLayers />}
      {look.id === 'winter' && <WinterLayers colors={look.wheel.lights.colors} />}
      {look.id === 'gameshow' && <GameShowLayers />}
      <div className="bd-flash" />
      <div className="bd-alarm" />
    </div>
  );
}
