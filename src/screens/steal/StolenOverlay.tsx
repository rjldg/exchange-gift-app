import { useEffect, useRef } from 'react';
import { useLook } from '../../looks/LookContext';
import { displayName } from '../../looks/looks';
import './steal.css';

export interface StolenOverlayProps {
  stealer: string;
  victim: string;
  gift: number;
  onSpinAgain: () => void;
  onShown?: () => void;
}

export function StolenOverlay({ stealer, victim, gift, onSpinAgain, onShown }: StolenOverlayProps) {
  const look = useLook();
  const shownRef = useRef(false);
  const onShownRef = useRef(onShown);
  onShownRef.current = onShown;

  // Fires once when the overlay appears, even when React mounts it twice in development.
  useEffect(() => {
    if (shownRef.current) return;
    shownRef.current = true;
    onShownRef.current?.();
  }, []);

  return (
    <div className="stolen-overlay" role="status" aria-live="assertive">
      <div className="stolen-flash" aria-hidden="true" />
      {look.id === 'gameshow' && (
        <>
          <div className="stolen-siren stolen-siren--left" aria-hidden="true" />
          <div className="stolen-siren stolen-siren--right" aria-hidden="true" />
        </>
      )}

      <div className="stolen-content">
        <div className="stolen-stamp">{look.stampText}</div>
        <p className="stolen-line">
          {`${displayName(look, stealer)} takes gift #${gift} from ${displayName(look, victim)}`}
        </p>
        <button type="button" className="btn-red stolen-again" onClick={onSpinAgain}>
          {`${victim.toLocaleUpperCase()}, SPIN AGAIN!`}
        </button>
      </div>
    </div>
  );
}
