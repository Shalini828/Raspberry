import React, { useEffect, useState } from 'react';

interface CommitNumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min'> {
  value: number;
  min: number;
  /** Called once when the user leaves the field or presses Enter, only if the number changed. */
  onCommit: (value: number) => void;
}

/**
 * Number field that saves on blur/Enter instead of on every keystroke, so typing "25"
 * sends one change (one server request in API mode), not two. Escape restores the value.
 */
export const CommitNumberInput: React.FC<CommitNumberInputProps> = ({ value, min, onCommit, ...rest }) => {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Math.floor(Number(draft));
    const next = Number.isFinite(parsed) ? Math.max(min, parsed) : value;
    setDraft(String(next));
    if (next !== value) onCommit(next);
  };

  return (
    <input
      {...rest}
      type="number"
      min={min}
      step={1}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(String(value));
      }}
    />
  );
};
