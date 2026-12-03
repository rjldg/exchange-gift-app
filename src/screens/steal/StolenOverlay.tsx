import './steal.css';

export interface StolenOverlayProps {
  stealer: string;
  victim: string;
  gift: number;
  onSpinAgain: () => void;
}

export function StolenOverlay({ stealer, victim, gift, onSpinAgain }: StolenOverlayProps) {
  const stealerUpper = stealer.toLocaleUpperCase();
  const victimUpper = victim.toLocaleUpperCase();

  return (
    <div className="stolen-overlay" role="status" aria-live="assertive">
      <div className="stolen-flash" aria-hidden="true" />
      <div className="stolen-siren stolen-siren--left" aria-hidden="true" />
      <div className="stolen-siren stolen-siren--right" aria-hidden="true" />

      <div className="stolen-content">
        <div className="stolen-stamp">STOLEN!</div>
        <p className="stolen-line">
          {`${stealerUpper} takes gift #${gift} from ${victimUpper}`}
        </p>
        <button type="button" className="btn-red stolen-again" onClick={onSpinAgain}>
          {`${victimUpper}, SPIN AGAIN!`}
        </button>
      </div>
    </div>
  );
}
