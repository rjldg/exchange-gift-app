import { useEffect } from 'react';
import type { Claim } from '../../game/types';
import { formatClaim } from './Claims';

// Every claim so far, oldest first, for when the ticker only has room for the latest few.
export function ClaimsDialog({ claims, onClose }: { claims: Claim[]; onClose(): void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog-card claims-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Who has what"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="dialog-title">{`WHO HAS WHAT (${claims.length})`}</h2>
        {claims.length === 0 ? (
          <p className="dialog-body">No gifts claimed yet.</p>
        ) : (
          <ol className="claims-dialog-list">
            {claims.map((claim) => (
              <li key={`${claim.player}-${claim.gift}`}>{formatClaim(claim)}</li>
            ))}
          </ol>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
