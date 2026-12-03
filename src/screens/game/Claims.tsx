import { Fragment, useState } from 'react';
import type { Claim } from '../../game/types';

export interface ClaimsProps {
  claims: Claim[];
  layout: 'tv' | 'phone';
}

function formatClaim(claim: Claim): string {
  return claim.stoleFrom
    ? `${claim.player} #${claim.gift} (stole from ${claim.stoleFrom})`
    : `${claim.player} #${claim.gift}`;
}

export function Claims({ claims, layout }: ClaimsProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (layout === 'tv') {
    const visible = claims.slice(-6);
    const hiddenCount = Math.max(0, claims.length - 6);

    return (
      <div className="claims-ticker" aria-label="Claimed so far">
        <span className="claims-prefix">Claimed:</span>{' '}
        {claims.length === 0 ? (
          <span className="claims-empty">none yet</span>
        ) : (
          <>
            {hiddenCount > 0 && (
              <span className="claims-more">{`+${hiddenCount} more · `}</span>
            )}
            {visible.map((claim, idx) => (
              <Fragment key={`${claim.player}-${claim.gift}`}>
                {idx > 0 && <span className="claims-sep" aria-hidden="true"> · </span>}
                <span className="claims-entry">{formatClaim(claim)}</span>
              </Fragment>
            ))}
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`claims-drawer${drawerOpen ? ' claims-drawer--open' : ''}`}>
      <button
        type="button"
        className="claims-drawer-toggle"
        aria-expanded={drawerOpen}
        onClick={() => setDrawerOpen((prev) => !prev)}
      >
        <span>{`Claimed so far (${claims.length})`}</span>
        <span aria-hidden="true">{drawerOpen ? '▼' : '▲'}</span>
      </button>
      {drawerOpen && (
        <div className="claims-drawer-panel">
          {claims.length === 0 ? (
            <p className="claims-drawer-empty">No gifts claimed yet.</p>
          ) : (
            <ul className="claims-drawer-list">
              {claims.map((claim) => (
                <li key={`${claim.player}-${claim.gift}`} className="claims-drawer-item">
                  {formatClaim(claim)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
