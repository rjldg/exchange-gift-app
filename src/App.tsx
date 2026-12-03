import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { DEFAULT_TITLE, createGame } from './game/engine';
import { canUndo, record, startHistory, undo, type History } from './game/history';
import { SAMPLE_NAMES } from './game/names';
import {
  clearGame,
  getStorage,
  loadGame,
  loadLook,
  loadMuted,
  loadSetup,
  saveGame,
  saveLook,
  saveMuted,
  saveSetup,
  type SetupDraft,
} from './game/persistence';
import { randomIndex, type RandomIndex } from './game/random';
import type { Action } from './game/types';
import { LookProvider } from './looks/LookContext';
import { MotionModeProvider } from './motion/MotionMode';
import { isTypingTarget } from './screens/game/shortcuts';
import { LOOKS, type LookId } from './looks/looks';
import { EndScreen } from './screens/end/EndScreen';
import { GameScreen } from './screens/game/GameScreen';
import { StartScreen } from './screens/start/StartScreen';
import { createSoundEngine, type SoundEngine } from './sound/sound';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { toggleFullscreen } from './ui/fullscreen';
import { useWakeLock } from './ui/wakeLock';
import { SPIN_DURATION_MS } from './wheel/spin';

export interface AppProps {
  storage?: Storage | null;
  random?: RandomIndex;
  spinDurationMs?: number;
  sound?: SoundEngine;
  shuffleRandom?: RandomIndex;
}

interface InitialData {
  history: History | null;
  setupDraft: SetupDraft;
  muted: boolean;
  notice: string | null;
}

function loadInitialData(storage: Storage | null): InitialData {
  const savedSetup = loadSetup(storage);
  const setupDraft: SetupDraft = savedSetup ?? {
    title: DEFAULT_TITLE,
    players: [...SAMPLE_NAMES],
  };
  const muted = loadMuted(storage);

  if (storage === null) {
    return {
      history: null,
      setupDraft,
      muted,
      notice: "This browser can't save the game, so a refresh will lose progress.",
    };
  }

  const loaded = loadGame(storage);
  if (loaded.status === 'invalid') {
    clearGame(storage);
    return {
      history: null,
      setupDraft,
      muted,
      notice: "We couldn't read the saved game, so we started fresh.",
    };
  }

  if (loaded.status === 'ok') {
    return {
      history: loaded.history,
      setupDraft,
      muted,
      notice: null,
    };
  }

  return {
    history: null,
    setupDraft,
    muted,
    notice: null,
  };
}

export default function App({
  storage: storageProp,
  random = randomIndex,
  spinDurationMs = SPIN_DURATION_MS,
  sound: soundProp,
  shuffleRandom = randomIndex,
}: AppProps) {
  const storage = useMemo(
    () => (storageProp !== undefined ? storageProp : getStorage()),
    [storageProp],
  );
  const sound = useMemo(() => soundProp ?? createSoundEngine(), [soundProp]);

  const initial = useMemo(() => loadInitialData(storage), [storage]);

  const [view, setView] = useState<'start' | 'game'>('start');
  const [history, setHistory] = useState<History | null>(initial.history);
  const [setupDraft, setSetupDraft] = useState<SetupDraft>(initial.setupDraft);
  const [muted, setMuted] = useState<boolean>(initial.muted);
  const [notice, setNotice] = useState<string | null>(initial.notice);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [lookId, setLookId] = useState<LookId>(() => loadLook(storage));

  // Set before the browser paints, so a saved look never flashes the default first.
  useLayoutEffect(() => {
    document.documentElement.dataset.look = lookId;
    // The phone browser's bar takes the look's colour too.
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.append(meta);
    }
    meta.content = LOOKS[lookId].themeColor;
  }, [lookId]);

  useEffect(() => {
    sound.setMuted(muted);
  }, [sound, muted]);

  // Covers the game and end screens: the start screen is fine to let the device sleep.
  useWakeLock(view === 'game' && history !== null);

  // F toggles fullscreen on every screen, but not while typing or while a pop-up or the menu is open.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key !== 'f' && e.key !== 'F') || e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"], [role="menu"]')) return;
      void toggleFullscreen();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const activeTitle =
      view === 'game' && history
        ? history.present.title
        : setupDraft.title.trim() || DEFAULT_TITLE;
    document.title = activeTitle;
  }, [view, history, setupDraft.title]);

  const canResume = history !== null && history.present.phase.kind !== 'over';

  function handleDraftChange(draft: SetupDraft) {
    setSetupDraft(draft);
    saveSetup(storage, draft);
  }

  function handleStart(title: string, players: string[]) {
    try {
      const game = createGame(title, players, shuffleRandom);
      const next = startHistory(game);
      setHistory(next);
      saveGame(storage, next);
      const draft: SetupDraft = { title: game.title, players: [...game.players] };
      setSetupDraft(draft);
      saveSetup(storage, draft);
      sound.unlock();
      setNotice(null);
      setFatalError(null);
      setView('game');
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : String(err));
    }
  }

  function handleResume() {
    if (!canResume) return;
    sound.unlock();
    setFatalError(null);
    setView('game');
  }

  function act(action: Action) {
    if (!history) return;
    try {
      const next = record(history, action);
      setHistory(next);
      saveGame(storage, next);
    } catch (err) {
      setFatalError(err instanceof Error ? err.message : String(err));
    }
  }

  function handleUndo() {
    if (!history) return;
    const next = undo(history);
    setHistory(next);
    saveGame(storage, next);
  }

  function handleToggleMute() {
    setMuted((prev) => {
      const next = !prev;
      saveMuted(storage, next);
      sound.setMuted(next);
      return next;
    });
  }

  // Saving can fail in a private window; the look still changes for this visit.
  function handleLookChange(id: LookId) {
    saveLook(storage, id);
    if (typeof document.startViewTransition === 'function') {
      document.startViewTransition(() => flushSync(() => setLookId(id)));
    } else {
      setLookId(id);
    }
  }

  function handleRestartOrNewGame() {
    if (history) {
      const draft: SetupDraft = {
        title: history.present.title,
        players: [...history.present.players],
      };
      setSetupDraft(draft);
      saveSetup(storage, draft);
    }
    clearGame(storage);
    setHistory(null);
    setFatalError(null);
    setView('start');
  }

  function handleBackToStartFromError() {
    setFatalError(null);
    setView('start');
  }

  const screenKey = view === 'game' && history ? (history.present.phase.kind === 'over' ? 'end' : 'game') : 'start';

  return (
    <MotionModeProvider>
      <LookProvider look={lookId}>
        <ErrorBoundary onReset={handleBackToStartFromError}>
          {fatalError !== null ? (
            <div className="fatal-screen" role="alert">
              <div className="dialog-card">
                <h1 className="dialog-title">Something went wrong</h1>
                <p className="dialog-body">{fatalError}</p>
                <div className="dialog-actions">
                  <button type="button" className="btn-red" onClick={handleBackToStartFromError}>
                    Back to start screen
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="screen-fade" key={screenKey}>
              {view === 'game' && history ? (
                history.present.phase.kind === 'over' ? (
                  <EndScreen
                    state={history.present}
                    sound={sound}
                    onNewGame={handleRestartOrNewGame}
                  />
                ) : (
                  <GameScreen
                    state={history.present}
                    canUndo={canUndo(history)}
                    muted={muted}
                    sound={sound}
                    random={random}
                    spinDurationMs={spinDurationMs}
                    onAction={act}
                    onUndo={handleUndo}
                    onToggleMute={handleToggleMute}
                    onRestart={handleRestartOrNewGame}
                    onLookChange={handleLookChange}
                  />
                )
              ) : (
                <StartScreen
                  initialTitle={setupDraft.title}
                  initialPlayers={setupDraft.players}
                  canResume={canResume}
                  notice={notice}
                  onDraftChange={handleDraftChange}
                  onStart={handleStart}
                  onResume={handleResume}
                  onLookChange={handleLookChange}
                />
              )}
            </div>
          )}
        </ErrorBoundary>
      </LookProvider>
    </MotionModeProvider>
  );
}
