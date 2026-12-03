import { useEffect, useMemo, useRef, useState } from 'react';
import { burst } from '../../effects/confetti';
import { eligibleStealers } from '../../game/engine';
import { randomIndex, type RandomIndex } from '../../game/random';
import type { Action, GameState } from '../../game/types';
import { Backdrop } from '../../looks/Backdrop';
import { useLook } from '../../looks/LookContext';
import { LookDialog } from '../../looks/LookPicker';
import { displayName, type LookId } from '../../looks/looks';
import { useStageMotion } from '../../motion/useStageMotion';
import { useMotionMode } from '../../motion/MotionMode';
import { useParallax } from '../../motion/useParallax';
import { useSparkles } from '../../motion/useSparkles';
import type { SoundEngine } from '../../sound/sound';
import { SPIN_DURATION_MS } from '../../wheel/spin';
import { Wheel, type SpinRequest } from '../../wheel/Wheel';
import { StealOff } from '../steal/StealOff';
import { StealPicker } from '../steal/StealPicker';
import { StolenOverlay } from '../steal/StolenOverlay';
import { AddPlayerDialog } from './AddPlayerDialog';
import { Claims } from './Claims';
import { CornerControls } from './CornerControls';
import { commandForKey, isTypingTarget, type ShortcutCommand } from './shortcuts';
import { useLayout } from './useLayout';
import './GameScreen.css';

export interface GameScreenProps {
  state: GameState;
  canUndo: boolean;
  muted: boolean;
  sound: SoundEngine;
  random?: RandomIndex;
  spinDurationMs?: number;
  onAction: (action: Action) => void;
  onUndo: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onLookChange?: (id: LookId) => void;
}

interface ActiveSpin {
  wheel: 'names' | 'gifts';
  request: SpinRequest;
}

export function GameScreen({
  state,
  canUndo,
  muted,
  sound,
  random = randomIndex,
  spinDurationMs = SPIN_DURATION_MS,
  onAction,
  onUndo,
  onToggleMute,
  onRestart,
  onLookChange,
}: GameScreenProps) {
  const layout = useLayout();
  const look = useLook();
  const motion = useStageMotion();
  const { mode } = useMotionMode();
  useParallax(motion.stageRef, mode === 'full');
  useSparkles(motion.stageRef, look.sparkles, mode !== 'reduced');
  const [spin, setSpin] = useState<ActiveSpin | null>(null);
  const [stealOffSpinning, setStealOffSpinning] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addPlayerOpen, setAddPlayerOpen] = useState(false);
  const [lookOpen, setLookOpen] = useState(false);
  const [stealOffSignal, setStealOffSignal] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [dismissedStolenFor, setDismissedStolenFor] = useState<GameState | null>(null);

  const spinningRef = useRef(false);
  const nextSpinIdRef = useRef(1);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    setDismissedStolenFor(null);
    setPickerOpen(false);
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const isSpinning = spin !== null || stealOffSpinning;
  const eligible = useMemo(() => eligibleStealers(state), [state]);

  const giftWheelData = useMemo(() => {
    if (state.phase.kind === 'stealWindow' || state.phase.kind === 'stealOff') {
      const wonGift = state.phase.gift;
      const sorted = [...state.giftWheel, wonGift].sort((a, b) => a - b);
      return {
        labels: sorted.map(String),
        highlightIndex: sorted.indexOf(wonGift),
      };
    }
    return {
      labels: state.giftWheel.map(String),
      highlightIndex: undefined,
    };
  }, [state.giftWheel, state.phase]);

  function startSpin(wheel: 'names' | 'gifts') {
    if (spinningRef.current) return;
    const current = stateRef.current;
    const count = wheel === 'names' ? current.namesWheel.length : current.giftWheel.length;
    if (count <= 0) return;

    spinningRef.current = true;
    sound.unlock();
    const index = random(count);
    const id = nextSpinIdRef.current++;
    setSpin({ wheel, request: { id, index, durationMs: spinDurationMs } });
    motion.spinStarted(spinDurationMs);
  }

  // Confetti starts from the top of the wheel that just landed, as a fraction of the screen.
  function wheelOrigin(variant: 'names' | 'gifts') {
    const wheel = motion.stageRef.current?.querySelector(`[data-wheel="${variant}"]`);
    if (!wheel) return undefined;
    const box = wheel.getBoundingClientRect();
    return {
      x: (box.left + box.width / 2) / window.innerWidth,
      y: (box.top + box.height * 0.15) / window.innerHeight,
    };
  }

  function handleNamesLanded(index: number) {
    spinningRef.current = false;
    setSpin(null);
    sound.land();
    motion.landed();
    burst('gift', look.confetti, wheelOrigin('names'));
    const name = stateRef.current.namesWheel[index];
    onAction({ type: 'nameLanded', name });
  }

  function handleGiftsLanded(index: number) {
    spinningRef.current = false;
    setSpin(null);
    sound.land();
    motion.landed();
    burst('gift', look.confetti, wheelOrigin('gifts'));
    const gift = stateRef.current.giftWheel[index];
    onAction({ type: 'giftLanded', gift });
  }

  function handleStealPickerConfirm(stealers: string[]) {
    setPickerOpen(false);
    if (stealers.length === 1) {
      sound.stolen();
    }
    onAction({ type: 'steal', stealers });
  }

  function handleStealOffLanded(winner: string) {
    sound.stolen();
    onAction({ type: 'stealOffLanded', winner });
  }

  function handleSpinAgain() {
    setDismissedStolenFor(state);
    startSpin('gifts');
  }

  function handleAddPlayerConfirm(name: string) {
    const giftNumber = state.nextGift;
    setAddPlayerOpen(false);
    onAction({ type: 'addPlayer', name });
    setToast(`${name} is in! Write #${giftNumber} on their gift.`);
  }

  const namesLit = state.phase.kind === 'pickName';
  const giftsLit = state.phase.kind === 'pickGift' || state.phase.kind === 'stealWindow';
  const isStealOff = state.phase.kind === 'stealOff';
  const showStolenOverlay =
    state.phase.kind === 'pickGift' &&
    state.phase.stolen !== undefined &&
    dismissedStolenFor !== state;
  const isStageDimmed = isStealOff || pickerOpen;

  // The same thing the main button on screen would do, for keyboards and presenter clickers.
  function runShortcut(command: ShortcutCommand) {
    const phase = state.phase.kind;
    if (command === 'primary') {
      if (phase === 'pickName') startSpin('names');
      else if (phase === 'pickGift') {
        if (showStolenOverlay) handleSpinAgain();
        else startSpin('gifts');
      } else if (phase === 'stealWindow') onAction({ type: 'noSteal' });
      else if (phase === 'stealOff') setStealOffSignal((n) => n + 1);
    } else if (command === 'steal') {
      if (phase === 'stealWindow' && eligible.length > 0) setPickerOpen(true);
    } else if (command === 'undo') {
      if (canUndo) onUndo();
    } else if (command === 'mute') {
      onToggleMute();
    }
  }
  const runShortcutRef = useRef(runShortcut);
  runShortcutRef.current = runShortcut;
  const blockedRef = useRef(false);
  blockedRef.current = isSpinning || pickerOpen || addPlayerOpen || lookOpen;

  useEffect(() => {
    // Keys a shortcut used; their key-up must not then press whatever button has focus.
    const handled = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      const command = commandForKey(e);
      // Fullscreen belongs to the App, so F works on every screen.
      if (command === null || command === 'fullscreen' || isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      // From here the key belongs to the game, so the focused button never also gets it,
      // even when the shortcut itself has to wait (mid-spin) or the key is held down.
      e.preventDefault();
      e.stopPropagation();
      handled.add(e.key);
      if (e.repeat || blockedRef.current || spinningRef.current) return;
      runShortcutRef.current(command);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!handled.delete(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Switching windows mid-press means the key-up never arrives here; forget those keys.
    const onBlur = () => handled.clear();
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // A new key per step remounts the banner, so its lines slide in again.
  const bannerKey = `${JSON.stringify(state.phase)}|${state.claims.length}`;
  let bannerKicker = '';
  let bannerHeadline: React.ReactNode = null;

  if (state.phase.kind === 'pickName') {
    bannerKicker = 'PICK A NAME';
    bannerHeadline = <span className="game-who-name">WHO&apos;S NEXT?</span>;
  } else if (state.phase.kind === 'pickGift') {
    bannerKicker = 'PICK A GIFT';
    bannerHeadline = (
      <>
        <span className="game-who-name">{displayName(look, state.phase.player)}</span>
        <span className="game-who-sub">
          {state.phase.stolen ? 'spins again!' : 'is up! Spin for a gift'}
        </span>
      </>
    );
  } else if (state.phase.kind === 'stealWindow') {
    bannerKicker = 'GIFT CLAIMED';
    bannerHeadline = (
      <>
        <span className="game-who-name">{displayName(look, state.phase.player)}</span>
        <span className="game-who-sub">{`gets gift #${state.phase.gift}!`}</span>
      </>
    );
  }

  const renderStealWindowControls = () => {
    if (state.phase.kind !== 'stealWindow') return null;
    const hasEligible = eligible.length > 0;
    return (
      <div className="game-steal-col">
        <div className="game-gift-tag">
          <span className="game-gift-tag-label">GIFT</span>
          <span className="game-gift-tag-num">{`#${state.phase.gift}`}</span>
        </div>
        {hasEligible ? (
          <>
            <button
              type="button"
              className="game-steal-btn"
              onClick={() => setPickerOpen(true)}
            >
              STEAL!
            </button>
            <button
              type="button"
              className="btn-ghost game-nosteal-btn"
              onClick={() => onAction({ type: 'noSteal' })}
            >
              NO STEAL ▸ NEXT NAME
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn-red game-results-btn"
            onClick={() => onAction({ type: 'noSteal' })}
          >
            SEE RESULTS ▸
          </button>
        )}
      </div>
    );
  };

  return (
    <div ref={motion.stageRef} className={`stage game-stage game-stage--${layout}`}>
      <Backdrop />

      {layout === 'tv' ? (
        <div className="canvas game-canvas">
          <div className={`game-stage-bg${isStageDimmed ? ' game-stage-bg--dim' : ''}`}>
            <div className="game-title">{state.title}</div>

            {!isStealOff && (
              <header className="game-banner" key={bannerKey}>
                <div className="game-kicker">{bannerKicker}</div>
                <div className="game-who">{bannerHeadline}</div>
              </header>
            )}

            <div className="game-wheel-slot game-wheel-slot--left">
              <Wheel
                labels={state.namesWheel}
                variant="names"
                lit={namesLit && !isStageDimmed}
                spin={spin?.wheel === 'names' ? spin.request : null}
                onTick={() => sound.tick()}
                onLanded={handleNamesLanded}
              />
            </div>

            <div className="game-wheel-slot game-wheel-slot--right">
              <Wheel
                labels={giftWheelData.labels}
                variant="gifts"
                lit={giftsLit && !isStageDimmed}
                highlightIndex={giftWheelData.highlightIndex}
                spin={spin?.wheel === 'gifts' ? spin.request : null}
                onTick={() => sound.tick()}
                onLanded={handleGiftsLanded}
              />
            </div>

            {(state.phase.kind === 'pickName' || state.phase.kind === 'pickGift') && (
              <button
                type="button"
                className={`btn-red game-roundspin ${
                  namesLit ? 'game-roundspin--left' : 'game-roundspin--right'
                }`}
                disabled={isSpinning}
                onClick={() => startSpin(namesLit ? 'names' : 'gifts')}
              >
                SPIN!
              </button>
            )}

            {renderStealWindowControls()}

            <div className={`game-cap game-cap--left${namesLit ? '' : ' game-cap--dim'}`}>
              {`NAMES · ${state.namesWheel.length} LEFT`}
            </div>
            <div className={`game-cap game-cap--right${giftsLit ? '' : ' game-cap--dim'}`}>
              {`GIFTS · ${state.giftWheel.length} LEFT`}
            </div>

            <Claims claims={state.claims} layout="tv" />
          </div>

          <CornerControls
            canUndo={canUndo}
            muted={muted}
            spinning={isSpinning}
            onUndo={onUndo}
            onToggleMute={onToggleMute}
            onOpenAddPlayer={() => setAddPlayerOpen(true)}
            onRestart={onRestart}
            onOpenLook={onLookChange ? () => setLookOpen(true) : undefined}
          />

          {toast && (
            <div className="game-toast" role="status">
              {toast}
            </div>
          )}

          {pickerOpen && state.phase.kind === 'stealWindow' && (
            <StealPicker
              gift={state.phase.gift}
              eligible={eligible}
              onConfirm={handleStealPickerConfirm}
              onCancel={() => setPickerOpen(false)}
            />
          )}

          {state.phase.kind === 'stealOff' && (
            <StealOff
              gift={state.phase.gift}
              contenders={state.phase.contenders}
              random={random}
              spinDurationMs={spinDurationMs}
              sound={sound}
              onLanded={handleStealOffLanded}
              onSpinningChange={setStealOffSpinning}
              onSpinStart={motion.spinStarted}
              spinSignal={stealOffSignal}
            />
          )}

          {showStolenOverlay && state.phase.kind === 'pickGift' && state.phase.stolen && (
            <StolenOverlay
              stealer={state.phase.stolen.by}
              victim={state.phase.player}
              gift={state.phase.stolen.gift}
              onSpinAgain={handleSpinAgain}
              onShown={motion.alarm}
            />
          )}
        </div>
      ) : (
        <div className="game-phone">
          <div className="game-phone-top">
            <div className="game-phone-title">{state.title}</div>
            <CornerControls
              canUndo={canUndo}
              muted={muted}
              spinning={isSpinning}
              onUndo={onUndo}
              onToggleMute={onToggleMute}
              onOpenAddPlayer={() => setAddPlayerOpen(true)}
              onRestart={onRestart}
              onOpenLook={onLookChange ? () => setLookOpen(true) : undefined}
            />
          </div>

          {toast && (
            <div className="game-toast game-toast--phone" role="status">
              {toast}
            </div>
          )}

          {!isStealOff && (
            <div className="game-phone-body">
              <header className="game-phone-banner" key={bannerKey}>
                <div className="game-kicker">{bannerKicker}</div>
                <div className="game-who">{bannerHeadline}</div>
              </header>

              <div className="game-phone-wheel">
                {namesLit ? (
                  <Wheel
                    labels={state.namesWheel}
                    variant="names"
                    lit
                    spin={spin?.wheel === 'names' ? spin.request : null}
                    onTick={() => sound.tick()}
                    onLanded={handleNamesLanded}
                  />
                ) : (
                  <Wheel
                    labels={giftWheelData.labels}
                    variant="gifts"
                    lit
                    highlightIndex={giftWheelData.highlightIndex}
                    spin={spin?.wheel === 'gifts' ? spin.request : null}
                    onTick={() => sound.tick()}
                    onLanded={handleGiftsLanded}
                  />
                )}
              </div>

              {(state.phase.kind === 'pickName' || state.phase.kind === 'pickGift') && (
                <button
                  type="button"
                  className="btn-red game-phone-spin"
                  disabled={isSpinning}
                  onClick={() => startSpin(namesLit ? 'names' : 'gifts')}
                >
                  SPIN!
                </button>
              )}

              {renderStealWindowControls()}

              <div className="game-phone-counts">
                <span className="game-count-chip">{`NAMES · ${state.namesWheel.length} LEFT`}</span>
                <span className="game-count-chip">{`GIFTS · ${state.giftWheel.length} LEFT`}</span>
              </div>

              <Claims claims={state.claims} layout="phone" />
            </div>
          )}

          {pickerOpen && state.phase.kind === 'stealWindow' && (
            <StealPicker
              gift={state.phase.gift}
              eligible={eligible}
              onConfirm={handleStealPickerConfirm}
              onCancel={() => setPickerOpen(false)}
            />
          )}

          {state.phase.kind === 'stealOff' && (
            <StealOff
              gift={state.phase.gift}
              contenders={state.phase.contenders}
              random={random}
              spinDurationMs={spinDurationMs}
              sound={sound}
              onLanded={handleStealOffLanded}
              onSpinningChange={setStealOffSpinning}
              onSpinStart={motion.spinStarted}
              spinSignal={stealOffSignal}
            />
          )}

          {showStolenOverlay && state.phase.kind === 'pickGift' && state.phase.stolen && (
            <StolenOverlay
              stealer={state.phase.stolen.by}
              victim={state.phase.player}
              gift={state.phase.stolen.gift}
              onSpinAgain={handleSpinAgain}
              onShown={motion.alarm}
            />
          )}
        </div>
      )}

      {lookOpen && onLookChange && <LookDialog onChange={onLookChange} onClose={() => setLookOpen(false)} />}

      {addPlayerOpen && (
        <AddPlayerDialog
          existingPlayers={state.players}
          nextGift={state.nextGift}
          onAdd={handleAddPlayerConfirm}
          onCancel={() => setAddPlayerOpen(false)}
        />
      )}
    </div>
  );
}
