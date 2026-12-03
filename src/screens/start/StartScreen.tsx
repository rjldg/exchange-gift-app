import { useRef, useState, type ClipboardEvent, type FormEvent } from 'react';
import { DEFAULT_TITLE, MAX_TITLE_LENGTH } from '../../game/engine';
import { addNames, checkNewName, parseNameList } from '../../game/names';
import type { SetupDraft } from '../../game/persistence';
import { Backdrop } from '../../looks/Backdrop';
import { useLook } from '../../looks/LookContext';
import { LookPicker } from '../../looks/LookPicker';
import type { LookId } from '../../looks/looks';
import { useMotionMode } from '../../motion/MotionMode';
import { useParallax } from '../../motion/useParallax';
import { useSparkles } from '../../motion/useSparkles';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { FullscreenButton } from '../../ui/fullscreen';
import './StartScreen.css';

export interface StartScreenProps {
  initialTitle: string;
  initialPlayers: string[];
  canResume: boolean;
  notice?: string | null;
  onDraftChange: (draft: SetupDraft) => void;
  onStart: (title: string, players: string[]) => void;
  onResume: () => void;
  onLookChange?: (id: LookId) => void;
}

export function StartScreen({
  initialTitle,
  initialPlayers,
  canResume,
  notice,
  onLookChange,
  onDraftChange,
  onStart,
  onResume,
}: StartScreenProps) {
  const look = useLook();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const { mode } = useMotionMode();
  useParallax(stageRef, mode === 'full');
  useSparkles(stageRef, look.sparkles, mode !== 'reduced');
  const [title, setTitle] = useState(initialTitle);
  const [players, setPlayers] = useState<string[]>(() => [...initialPlayers]);
  const [inputValue, setInputValue] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);

  function updateDraft(nextTitle: string, nextPlayers: string[]) {
    onDraftChange({ title: nextTitle, players: nextPlayers });
  }

  function handleTitleChange(nextTitle: string) {
    const capped = nextTitle.slice(0, MAX_TITLE_LENGTH);
    setTitle(capped);
    updateDraft(capped, players);
  }

  function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseNameList(inputValue);
    if (parsed.length >= 2) {
      addList(parsed);
      return;
    }
    // Stray commas ("Ana," or just ",") are separators, never part of a name.
    const check = checkNewName(parsed[0] ?? '', players);
    if (!check.ok) {
      setFeedback({ text: check.reason, isError: true });
      return;
    }
    const nextPlayers = [...players, check.name];
    setPlayers(nextPlayers);
    setInputValue('');
    setFeedback(null);
    updateDraft(title, nextPlayers);
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (!/[\r\n,;]/.test(text)) {
      return;
    }
    e.preventDefault();
    addList(parseNameList(text));
  }

  // Adds several names at once and reports what was added and what was skipped.
  function addList(parsed: string[]) {
    const result = addNames(players, parsed);
    setPlayers(result.players);
    setInputValue('');
    updateDraft(title, result.players);

    const skippedPart =
      result.skipped.length > 0
        ? ` Skipped ${result.skipped.length} (already in or too long): ${result.skipped.map((s) => s.name).join(', ')}.`
        : '';
    setFeedback({
      text: `Added ${result.added.length}.${skippedPart}`,
      isError: false,
    });
  }

  function handleRemovePlayer(name: string) {
    const nextPlayers = players.filter((p) => p !== name);
    setPlayers(nextPlayers);
    setFeedback(null);
    updateDraft(title, nextPlayers);
  }

  function handleConfirmClear() {
    setPlayers([]);
    setFeedback(null);
    setConfirmClear(false);
    updateDraft(title, []);
  }

  function doStart() {
    const cleanTitle = title.trim() || DEFAULT_TITLE;
    onStart(cleanTitle, players);
  }

  function handleStartClick() {
    if (players.length < 2) return;
    if (canResume) {
      setConfirmReplace(true);
    } else {
      doStart();
    }
  }

  const giftRange = players.length > 0 ? `1\u2013${players.length}` : '0';

  return (
    <div ref={stageRef} className="stage start-stage">
      <Backdrop />

      <div className="canvas start-canvas">
        <div className="corner-controls screen-corner">
          <FullscreenButton />
        </div>
        <header className="start-top">
          <div className="start-kicker">Set up your game</div>
          <div className="start-titlebox">
            <input
              type="text"
              className="start-title-input"
              aria-label="Game title"
              maxLength={MAX_TITLE_LENGTH}
              placeholder={DEFAULT_TITLE}
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
            />
            <span className="start-title-pen" aria-hidden="true">
              ✎
            </span>
          </div>
          <div className="start-hint">Tap the title to rename it</div>
        </header>

        {notice && (
          <div className="notice-banner start-notice" role="status">
            {notice}
          </div>
        )}

        <main className="start-cards">
          <section className="start-card start-players" aria-label="Players">
            <div className="start-card-head">
              <h2>PLAYERS</h2>
              <div className="start-head-meta">
                <span>{players.length} players</span>
                <button
                  type="button"
                  className="start-clear-btn"
                  disabled={players.length === 0}
                  onClick={() => setConfirmClear(true)}
                >
                  Clear all
                </button>
              </div>
            </div>

            <form className="start-add-form" onSubmit={handleAddSubmit}>
              <input
                type="text"
                className="start-add-input"
                aria-label="Add a player"
                placeholder="Type a name and press Enter, or paste a whole list"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onPaste={handlePaste}
              />
            </form>

            {feedback && (
              <p
                className={`start-feedback${feedback.isError ? ' start-feedback--error' : ''}`}
                role={feedback.isError ? 'alert' : 'status'}
              >
                {feedback.text}
              </p>
            )}

            <div className="start-chips">
              {players.map((name) => (
                <span key={name} className="start-chip">
                  <span className="start-chip-name">{name}</span>
                  <button
                    type="button"
                    className="start-chip-remove"
                    aria-label={`Remove ${name}`}
                    onClick={() => handleRemovePlayer(name)}
                  >
                    &times;
                  </button>
                </span>
              ))}
            </div>
          </section>

          <section className="start-card start-gifts" aria-label="Gifts">
            <h2>GIFTS</h2>
            <div className="start-gifts-range">{giftRange}</div>
            <div className="start-gifts-sub">ONE PER PLAYER</div>
            <p className="start-gifts-note">Write these numbers on the gifts before you start.</p>

            {onLookChange && <LookPicker onChange={onLookChange} />}

            <div className="start-cta-wrap">
              <button
                type="button"
                className="btn-red start-btn"
                disabled={players.length < 2}
                onClick={handleStartClick}
              >
                START GAME
              </button>
              {players.length < 2 && (
                <p className="start-helper">Add at least 2 players</p>
              )}
              {canResume && (
                <button type="button" className="start-resume" onClick={onResume}>
                  Resume the game in progress
                </button>
              )}
            </div>
          </section>
        </main>
      </div>

      {confirmClear && (
        <ConfirmDialog
          title="Remove all players?"
          body="You can paste a new list after."
          confirmLabel="REMOVE ALL"
          onConfirm={handleConfirmClear}
          onCancel={() => setConfirmClear(false)}
        />
      )}

      {confirmReplace && (
        <ConfirmDialog
          title="Start a new game?"
          body="The game in progress will be lost."
          confirmLabel="START NEW GAME"
          onConfirm={() => {
            setConfirmReplace(false);
            doStart();
          }}
          onCancel={() => setConfirmReplace(false)}
        />
      )}
    </div>
  );
}
