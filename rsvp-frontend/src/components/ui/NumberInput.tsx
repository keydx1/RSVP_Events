import { useEffect, useState } from 'react';
import { Input } from './Input';
import type { InputProps } from './Input';

type NumberInputProps = Omit<InputProps, 'type' | 'value' | 'onChange'> & {
  value: number;
  onValueChange: (value: number) => void;
};

/**
 * Number field that keeps its own draft while typing.
 *
 * A directly controlled `type="number"` coerces an empty field back to 0, so a
 * value like "0" can never be erased. This keeps whatever the organizer typed
 * (including an empty string) until they leave the field, then normalises and
 * clamps the number.
 */
export function NumberInput({ value, onValueChange, min, max, ...rest }: NumberInputProps) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);

  // Follow values changed from elsewhere (a preset, an undo, another element).
  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  function normalize(next: number): number {
    const lowest = min === undefined ? Number.NEGATIVE_INFINITY : Number(min);
    const highest = max === undefined ? Number.POSITIVE_INFINITY : Number(max);
    return Math.min(highest, Math.max(lowest, next));
  }

  return (
    <Input
      {...rest}
      type="number"
      min={min}
      max={max}
      value={draft}
      onFocus={() => setEditing(true)}
      onChange={(event) => {
        const raw = event.target.value;
        setDraft(raw);
        // Leaving the field empty never commits a number; the organizer can
        // clear every 0 first and then type the replacement.
        if (raw !== '' && Number.isFinite(Number(raw))) onValueChange(Number(raw));
      }}
      onBlur={() => {
        setEditing(false);
        const typed = draft.trim();
        const next = typed === '' || !Number.isFinite(Number(typed)) ? 0 : Number(typed);
        const safe = normalize(next);
        onValueChange(safe);
        setDraft(String(safe));
      }}
    />
  );
}
