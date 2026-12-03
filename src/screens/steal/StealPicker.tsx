import { useEffect, useMemo, useState } from 'react';
import './steal.css';

export interface StealPickerProps {
  gift: number;
  eligible: string[];
  onConfirm: (stealers: string[]) => void;
  onCancel: () => void;
}

export function StealPicker({ gift, eligible, onConfirm, onCancel }: StealPickerProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return eligible;
    return eligible.filter((name) => name.toLocaleLowerCase().includes(q));
  }, [eligible, query]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  function toggleName(name: string) {
    setSelected((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );
  }

  const orderedSelected = useMemo(
    () => eligible.filter((name) => selectedSet.has(name)),
    [eligible, selectedSet],
  );

  let confirmLabel: string;
  if (orderedSelected.length === 0) {
    confirmLabel = 'TAP WHO SHOUTED';
  } else if (orderedSelected.length === 1) {
    confirmLabel = `${orderedSelected[0].toLocaleUpperCase()} STEALS #${gift}!`;
  } else {
    confirmLabel = `STEAL-OFF! (${orderedSelected.length})`;
  }

  return (
    <div className="steal-picker-backdrop" onClick={onCancel}>
      <div
        className="steal-picker-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Who's stealing gift #${gift}?`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="steal-picker-handle" aria-hidden="true" />
        <h2 className="steal-picker-title">WHO&apos;S STEALING GIFT #{gift}?</h2>
        <p className="steal-picker-sub">
          Tap everyone who shouted. Only people who haven&apos;t had a turn yet are listed.
        </p>

        <input
          type="search"
          className="steal-picker-search"
          aria-label="Find a name"
          placeholder="Type to find a name…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="steal-picker-grid">
          {filtered.map((name) => {
            const isSelected = selectedSet.has(name);
            return (
              <button
                key={name}
                type="button"
                aria-pressed={isSelected}
                className={`steal-chip${isSelected ? ' steal-chip--selected' : ''}`}
                onClick={() => toggleName(name)}
              >
                {name}
              </button>
            );
          })}
        </div>

        <div className="steal-picker-foot">
          <span className="steal-picker-count">{orderedSelected.length} shouted</span>
          <div className="steal-picker-actions">
            <button type="button" className="btn-ghost steal-picker-cancel" onClick={onCancel}>
              CANCEL
            </button>
            <button
              type="button"
              className="btn-red steal-picker-confirm"
              disabled={orderedSelected.length === 0}
              onClick={() => onConfirm(orderedSelected)}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
