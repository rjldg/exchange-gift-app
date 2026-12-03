import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { FullscreenButton } from '../../ui/fullscreen';
import { SHORTCUT_LINES } from './shortcuts';

export interface CornerControlsProps {
  canUndo: boolean;
  muted: boolean;
  spinning: boolean;
  onUndo: () => void;
  onToggleMute: () => void;
  onOpenAddPlayer: () => void;
  onRestart: () => void;
  onOpenLook?: () => void;
}

export function CornerControls({
  canUndo,
  muted,
  spinning,
  onUndo,
  onToggleMute,
  onOpenAddPlayer,
  onRestart,
  onOpenLook,
}: CornerControlsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div ref={wrapRef} className="corner-controls">
      <button
        type="button"
        className="corner-btn"
        aria-label="Undo"
        title="Undo"
        disabled={!canUndo || spinning}
        onClick={onUndo}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" className="corner-icon">
          <path
            d="M9 14L4 9l5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </button>

      <button
        type="button"
        className="corner-btn"
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
        title={muted ? 'Unmute sound' : 'Mute sound'}
        onClick={onToggleMute}
      >
        {muted ? (
          <svg viewBox="0 0 24 24" aria-hidden="true" className="corner-icon">
            <path
              d="M11 5L6 9H3v6h3l5 4V5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M22 9l-6 6M16 9l6 6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" className="corner-icon">
            <path
              d="M11 5L6 9H3v6h3l5 4V5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M15.5 8.5a5 5 0 0 1 0 7M18.8 5.8a9 9 0 0 1 0 12.4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        )}
      </button>

      <FullscreenButton />

      <div className="corner-menu-wrap">
        <button
          type="button"
          className="corner-btn"
          aria-label="Menu"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          title="Menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="corner-icon">
            <path
              d="M4 7h16M4 12h16M4 17h16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </button>

        {menuOpen && (
          <div className="corner-menu" role="menu">
            <button
              type="button"
              role="menuitem"
              className="corner-menu-item"
              disabled={spinning}
              onClick={() => {
                setMenuOpen(false);
                onOpenAddPlayer();
              }}
            >
              Add player
            </button>
            {onOpenLook && (
              // Stays enabled while a wheel spins: changing the look never touches the game.
              <button
                type="button"
                role="menuitem"
                className="corner-menu-item"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenLook();
                }}
              >
                Change look
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="corner-menu-item corner-menu-item--danger"
              onClick={() => {
                setMenuOpen(false);
                setConfirmRestart(true);
              }}
            >
              Restart game
            </button>
            <div className="corner-menu-keys" role="none">
              <div className="corner-menu-keys-title">Keyboard shortcuts</div>
              <ul>
                {SHORTCUT_LINES.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {confirmRestart && (
        <ConfirmDialog
          title="Restart the game?"
          body="Everyone goes back on the wheels. The players list stays."
          confirmLabel="RESTART"
          onConfirm={() => {
            setConfirmRestart(false);
            onRestart();
          }}
          onCancel={() => setConfirmRestart(false)}
        />
      )}
    </div>
  );
}
