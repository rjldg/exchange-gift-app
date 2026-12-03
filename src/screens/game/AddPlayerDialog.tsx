import { useEffect, useState, type FormEvent } from 'react';
import { MAX_NAME_LENGTH, checkNewName } from '../../game/names';

export interface AddPlayerDialogProps {
  existingPlayers: readonly string[];
  nextGift: number;
  onAdd: (name: string) => void;
  onCancel: () => void;
}

export function AddPlayerDialog({
  existingPlayers,
  nextGift,
  onAdd,
  onCancel,
}: AddPlayerDialogProps) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // Commas now separate names elsewhere, so a list here is almost certainly a mistake.
    if (/[,;]/.test(value)) {
      setError('Add one player at a time.');
      return;
    }
    const check = checkNewName(value, existingPlayers);
    if (!check.ok) {
      setError(check.reason);
      return;
    }
    onAdd(check.name);
  }

  return (
    <div className="dialog-backdrop" onClick={onCancel}>
      <div
        className="dialog-card add-player-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Add player"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="dialog-title">ADD PLAYER</h2>
        <p className="dialog-body">
          They&apos;ll join the names wheel and add gift #{nextGift} to the gift wheel.
        </p>

        <form className="add-player-form" onSubmit={handleSubmit}>
          <input
            type="text"
            className="add-player-input"
            aria-label="Player name"
            placeholder="Type player's name"
            maxLength={MAX_NAME_LENGTH + 10}
            autoFocus
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
          />
          {error && (
            <p className="add-player-error" role="alert">
              {error}
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" className="btn-ghost" onClick={onCancel}>
              CANCEL
            </button>
            <button type="submit" className="btn-red">
              ADD
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
