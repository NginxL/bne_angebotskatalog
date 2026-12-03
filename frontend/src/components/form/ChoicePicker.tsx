import { IconPlus, IconTrash, IconX } from '@tabler/icons-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Option } from './Fields';

// As large as the SDG icons on the offer page
const TILE = 'h-28 w-28 rounded text-2xl';
// Like the page's `Tag`
const CHIP = 'inline-flex h-8 items-center gap-1 rounded-full bg-[var(--border)] pl-3 pr-1 text-sm text-[var(--text-h)]';

interface ChoicePickerProps<T extends string | number> {
  /** What one choice is, singular and plural ("Zielgruppe", "Zielgruppen"); names the controls. */
  noun: { one: string; many: string };
  options: Option<T>[];
  /** Chosen values; values not in `options` (own entries) are kept after the others. */
  values: T[];
  onChange: (values: T[]) => void;
  /** How a chosen value reads, also in its remove button ("… entfernen"). */
  labelOf: (value: T) => string;
  /** Chosen values as large tiles (the SDG icons) instead of chips; the "+" is a tile too. */
  tile?: (value: T) => ReactNode;
  /** An icon in front of each option of the list. */
  optionIcon?: (value: T) => ReactNode;
  /** A text field in the list for an entry that isn't an option; `add` stores it. */
  custom?: { label: string; maxLength: number; add: (text: string) => void };
}

/**
 * Chosen values as they appear on the detail page (tiles or chips), each with a remove button,
 * and a "+" that opens a list of the other options.
 */
export const ChoicePicker = <T extends string | number>({
  noun,
  options,
  values,
  onChange,
  labelOf,
  tile,
  optionIcon,
  custom,
}: ChoicePickerProps<T>) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const listId = useId();
  const rootRef = useRef<HTMLUListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstRef = useRef<HTMLButtonElement & HTMLInputElement>(null);
  const known = new Set(options.map((option) => option.value));
  const remaining = options.filter((option) => !values.includes(option.value));
  const chosen = [
    ...options.filter((option) => values.includes(option.value)).map((option) => option.value),
    ...values.filter((value) => !known.has(value)),
  ];

  useEffect(() => {
    if (!open) return;
    firstRef.current?.focus();
    const closeOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, [open]);

  const close = () => {
    setOpen(false);
    setText('');
    toggleRef.current?.focus();
  };
  const add = (value: T) => {
    const next = new Set([...values, value]);
    onChange([...options.map((option) => option.value).filter((option) => next.has(option)), ...values.filter((v) => !known.has(v))]);
    close();
  };
  const addCustom = () => {
    if (!text.trim()) return;
    custom?.add(text.trim());
    close();
  };
  const onCustomKey = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter would submit the form
    if (event.key !== 'Enter') return;
    event.preventDefault();
    addCustom();
  };

  return (
    <ul ref={rootRef} aria-label={`Gewählte ${noun.many}`} className={`flex flex-wrap ${tile ? 'gap-4' : 'gap-2'}`}>
      {chosen.map((value) => (
        <li key={value} className={tile ? 'relative' : undefined}>
          {tile ? (
            <>
              {tile(value)}
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== value))}
                aria-label={`${labelOf(value)} entfernen`}
                className="absolute bottom-1 right-1 rounded-full bg-white/90 p-1.5 text-red-700 shadow hover:bg-white"
              >
                <IconTrash size={16} aria-hidden="true" />
              </button>
            </>
          ) : (
            <span className={CHIP}>
              {labelOf(value)}
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== value))}
                aria-label={`${labelOf(value)} entfernen`}
                className="rounded-full p-1 hover:bg-[var(--bg)] hover:text-red-700"
              >
                <IconX size={14} aria-hidden="true" />
              </button>
            </span>
          )}
        </li>
      ))}
      {(remaining.length > 0 || custom) && (
        <li
          className="relative"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && open) close();
          }}
        >
          <button
            ref={toggleRef}
            type="button"
            aria-label={`${noun.one} hinzufügen`}
            aria-expanded={open}
            aria-controls={listId}
            onClick={() => setOpen(!open)}
            className={
              tile
                ? `${TILE} flex items-center justify-center border-2 border-dashed border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--accent)]`
                : 'inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-dashed border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--accent)]'
            }
          >
            <IconPlus size={tile ? 40 : 16} stroke={1.5} aria-hidden="true" />
          </button>
          {open && (
            <div
              id={listId}
              className="absolute left-0 top-full z-20 mt-2 w-80 rounded-md border border-[var(--border)] bg-[var(--bg)] py-1 shadow-lg"
            >
              {remaining.length > 0 && (
                <ul aria-label={`Weitere ${noun.many}`} className="max-h-72 overflow-auto">
                  {remaining.map((option, index) => (
                    <li key={option.value}>
                      <button
                        ref={index === 0 ? firstRef : undefined}
                        type="button"
                        onClick={() => add(option.value)}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-[var(--border)] focus:bg-[var(--border)] focus:outline-none"
                      >
                        {optionIcon?.(option.value)}
                        {option.label}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {custom && (
                <div className="flex gap-2 border-t border-[var(--border)] px-3 pb-2 pt-3 first:border-t-0">
                  <input
                    ref={remaining.length === 0 ? firstRef : undefined}
                    aria-label={custom.label}
                    placeholder={custom.label}
                    value={text}
                    maxLength={custom.maxLength}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={onCustomKey}
                    className="h-9 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-sm text-[var(--text-h)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustom}
                    disabled={!text.trim()}
                    className="rounded-md border border-[var(--border)] px-3 text-sm hover:border-[var(--accent)] disabled:opacity-50"
                  >
                    Hinzufügen
                  </button>
                </div>
              )}
            </div>
          )}
        </li>
      )}
    </ul>
  );
};
