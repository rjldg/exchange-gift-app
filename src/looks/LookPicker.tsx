import { useEffect, useId } from 'react';
import { useLook } from './LookContext';
import { LOOKS, LOOK_IDS, type LookId } from './looks';
import './LookPicker.css';

export function LookPicker({ onChange }: { onChange(id: LookId): void }) {
  const current = useLook().id;
  const headingId = useId();
  return (
    <div className="look-picker" role="group" aria-labelledby={headingId}>
      <div className="look-picker-head" id={headingId}>
        LOOK
      </div>
      <div className="look-picker-options">
        {LOOK_IDS.map((id) => {
          const look = LOOKS[id];
          return (
            <button
              key={id}
              type="button"
              className="look-option"
              aria-pressed={current === id}
              onClick={() => onChange(id)}
            >
              <span className="look-swatch" aria-hidden="true">
                {look.swatch.map((color, i) => (
                  <span key={i} className="look-swatch-dot" style={{ background: color }} />
                ))}
              </span>
              <span className="look-option-name">{look.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LookDialog({ onChange, onClose }: { onChange(id: LookId): void; onClose(): void }) {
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
        className="dialog-card look-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Change look"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="dialog-title">Change look</h2>
        <LookPicker
          onChange={(id) => {
            onChange(id);
            onClose();
          }}
        />
        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
