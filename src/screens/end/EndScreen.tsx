import { useEffect, useMemo, useRef, useState } from 'react';
import { burst } from '../../effects/confetti';
import type { GameState } from '../../game/types';
import { Backdrop } from '../../looks/Backdrop';
import { useLook } from '../../looks/LookContext';
import { useMotionMode } from '../../motion/MotionMode';
import { useParallax } from '../../motion/useParallax';
import { useSparkles } from '../../motion/useSparkles';
import type { SoundEngine } from '../../sound/sound';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { FullscreenButton } from '../../ui/fullscreen';
import { formatResults } from './results';
import './EndScreen.css';

export interface EndScreenProps {
  state: GameState;
  sound: SoundEngine;
  onNewGame: () => void;
}

export function EndScreen({ state, sound, onNewGame }: EndScreenProps) {
  const look = useLook();
  const [confirmNewGame, setConfirmNewGame] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { mode } = useMotionMode();
  useParallax(stageRef, mode === 'full');
  useSparkles(stageRef, look.sparkles, mode !== 'reduced');
  const celebratedRef = useRef(false);

  useEffect(() => {
    if (celebratedRef.current) return;
    celebratedRef.current = true;
    sound.celebrate();
    burst('finale', look.confetti);
  }, [sound, look]);

  const sortedClaims = useMemo(
    () => [...state.claims].sort((a, b) => a.gift - b.gift),
    [state.claims],
  );

  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(formatResults(state));
      setCopyStatus('copied');
    } catch {
      // No permission or no API (older browsers, non-secure pages): show the text to copy by hand.
      setCopyStatus('failed');
    }
  }

  const colClass =
    sortedClaims.length <= 5
      ? ' end-list--cols-1'
      : sortedClaims.length <= 12
        ? ' end-list--cols-2'
        : sortedClaims.length <= 20
          ? ' end-list--cols-4'
          : ' end-list--cols-5';

  return (
    <div ref={stageRef} className="stage end-stage">
      <Backdrop />

      <div className="canvas end-canvas">
        <div className="corner-controls screen-corner">
          <FullscreenButton />
        </div>
        <header className="end-header">
          <div className="end-kicker">That&apos;s a wrap!</div>
          <h1 className="end-title">{state.title}</h1>
        </header>

        <section className="end-card" aria-label="Results">
          <h2 className="end-heading">WHO GOT WHAT</h2>
          <ul className={`end-list${colClass}`}>
            {sortedClaims.map((claim) => (
              <li key={claim.gift} className="end-row" data-testid="result-row">
                <span className="end-gift">{`#${claim.gift}`}</span>
                <div className="end-player-wrap">
                  <span className="end-player">{claim.player}</span>
                  {claim.stoleFrom && (
                    <span className="end-steal">{`stole from ${claim.stoleFrom}`}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <footer className="end-footer">
          {copyStatus === 'copied' && (
            <p className="end-copy-status" role="status">
              Copied! Paste it in your group chat.
            </p>
          )}
          {copyStatus === 'failed' && (
            <div className="end-copy-fallback">
              <p className="end-copy-status" role="status">
                Couldn&apos;t copy automatically. Select the text and copy it.
              </p>
              <textarea
                className="end-copy-text"
                readOnly
                aria-label="Results text"
                value={formatResults(state)}
                onFocus={(e) => e.currentTarget.select()}
              />
            </div>
          )}
          <div className="end-actions">
            <button type="button" className="btn-ghost end-copy-btn" onClick={() => void handleCopy()}>
              COPY RESULTS
            </button>
            <button
              type="button"
              className="btn-red end-new-btn"
              onClick={() => setConfirmNewGame(true)}
            >
              NEW GAME
            </button>
          </div>
        </footer>
      </div>

      {confirmNewGame && (
        <ConfirmDialog
          title="Start a new game?"
          body="This clears the results. The players list stays."
          confirmLabel="NEW GAME"
          onConfirm={() => {
            setConfirmNewGame(false);
            onNewGame();
          }}
          onCancel={() => setConfirmNewGame(false)}
        />
      )}
    </div>
  );
}
