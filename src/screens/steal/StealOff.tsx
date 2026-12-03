import { useEffect, useRef, useState } from 'react';
import type { RandomIndex } from '../../game/random';
import { useLook } from '../../looks/LookContext';
import { displayName } from '../../looks/looks';
import type { SoundEngine } from '../../sound/sound';
import { Wheel, type SpinRequest } from '../../wheel/Wheel';
import './steal.css';

export interface StealOffProps {
  gift: number;
  contenders: string[];
  random: RandomIndex;
  spinDurationMs: number;
  sound: SoundEngine;
  onLanded: (winner: string) => void;
  onSpinningChange?: (spinning: boolean) => void;
  onSpinStart?: (durationMs: number) => void;
  // Each new value spins, exactly as pressing SPIN! does (used by keyboard shortcuts).
  spinSignal?: number;
}

export function StealOff({
  gift,
  contenders,
  random,
  spinDurationMs,
  sound,
  onLanded,
  onSpinningChange,
  onSpinStart,
  spinSignal,
}: StealOffProps) {
  const look = useLook();
  const [spin, setSpin] = useState<SpinRequest | null>(null);
  const [spinning, setSpinning] = useState(false);
  const spinningRef = useRef(false);
  const nextSpinIdRef = useRef(1);

  function handleSpin() {
    if (spinningRef.current || contenders.length === 0) return;
    spinningRef.current = true;
    setSpinning(true);
    onSpinningChange?.(true);
    sound.unlock();

    const index = random(contenders.length);
    const id = nextSpinIdRef.current++;
    setSpin({ id, index, durationMs: spinDurationMs });
    onSpinStart?.(spinDurationMs);
  }

  const lastSignalRef = useRef(spinSignal);
  useEffect(() => {
    if (spinSignal === undefined || spinSignal === lastSignalRef.current) return;
    lastSignalRef.current = spinSignal;
    handleSpin();
    // handleSpin is fresh on every render; only a new signal should trigger it.
  }, [spinSignal]);

  function handleWheelLanded(index: number) {
    spinningRef.current = false;
    setSpinning(false);
    onSpinningChange?.(false);
    onLanded(contenders[index]);
  }

  return (
    <div className="steal-off">
      <div className="steal-off-banner">
        <div className="steal-off-kicker">Who gets gift #{gift}?</div>
        <h2 className="steal-off-headline">STEAL-OFF!</h2>
      </div>

      <div className="steal-off-body">
        <div className="steal-off-side-left">
          <h3 className="steal-off-side-heading">IN THE STEAL-OFF</h3>
          <ul className="steal-off-contenders">
            {contenders.map((name) => (
              <li key={name} className="steal-off-contender">
                {displayName(look, name)}
              </li>
            ))}
          </ul>
        </div>

        <div className="steal-off-wheel-wrap">
          <Wheel
            labels={contenders}
            variant="stealOff"
            lit
            spin={spin}
            onTick={() => sound.tick()}
            onLanded={handleWheelLanded}
          />
        </div>

        <div className="steal-off-side-right">
          <button
            type="button"
            className="btn-red steal-off-spin-btn"
            disabled={spinning}
            onClick={handleSpin}
          >
            SPIN!
          </button>
          <p className="steal-off-note">
            Losers stay on the names wheel and can steal again later.
          </p>
        </div>
      </div>
    </div>
  );
}
