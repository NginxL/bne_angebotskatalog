import { IconChevronDown } from '@tabler/icons-react';
import { useId, type HTMLInputTypeAttribute, type ReactNode } from 'react';

const CONTROL =
  'w-full border bg-[var(--bg)] text-[var(--text-h)] placeholder:text-[var(--text)] placeholder:opacity-60 ' +
  'focus:border-[var(--accent)] focus:outline-none read-only:opacity-70 disabled:opacity-70';

/** The border tells the state: invalid (red), required but still empty (amber), else neutral. */
/** Height, corners and padding unless `controlClassName` sets them. */
const LINE = 'h-11 rounded-md px-3 py-2';
const BOX = 'rounded-md px-3 py-2';
// Room on the right for the own caret (the native one sits at the border)
const SELECT_LINE = 'h-11 rounded-md py-2 pl-3 pr-9';

const borderClass = (error: string | undefined, missing: boolean) =>
  error ? 'border-red-600' : missing ? 'border-amber-500 dark:border-amber-400' : 'border-[var(--border)]';

interface FieldProps {
  label: string;
  /** Shown below the control, which is marked invalid. */
  error?: string;
  hint?: string;
  /** Marked by an amber border while empty (no asterisk). */
  required?: boolean;
  /** Only for screen readers: the placeholder or the layout around says what goes in. */
  hideLabel?: boolean;
  /** Height, corners, padding and font of the control, e.g. a heading-sized name; replaces the defaults. */
  controlClassName?: string;
}

interface FieldFrameProps extends FieldProps {
  id: string;
  children: ReactNode;
}

const FieldFrame = ({ id, label, error, hint, hideLabel, children }: FieldFrameProps) => (
  <div className="flex min-w-0 flex-col gap-1">
    <label htmlFor={id} className={hideLabel ? 'sr-only' : 'text-sm font-semibold text-[var(--text-h)]'}>
      {label}
    </label>
    {children}
    {hint && (
      <p id={`${id}-hint`} className="text-xs">
        {hint}
      </p>
    )}
    {error && (
      <p id={`${id}-error`} className="text-sm text-red-700 dark:text-red-400">
        {error}
      </p>
    )}
  </div>
);

/** Props that connect a control to its label, hint and error, and colour its border. */
const controlProps = (id: string, { error, hint, required }: FieldProps, value: string, sizeClass: string) => ({
  id,
  required,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
  className: `${CONTROL} ${borderClass(error, required === true && value.trim() === '')} ${sizeClass}`,
});

/** The props `FieldFrame` takes, without the control's own. */
const frameProps = ({ label, error, hint, required, hideLabel }: FieldProps) => ({ label, error, hint, required, hideLabel });

interface TextFieldProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
  type?: HTMLInputTypeAttribute;
  inputMode?: 'text' | 'numeric' | 'decimal' | 'email' | 'tel' | 'url';
  readOnly?: boolean;
  maxLength?: number;
  autoComplete?: string;
  placeholder?: string;
}

export const TextField = ({
  value,
  onChange,
  type = 'text',
  inputMode,
  readOnly,
  maxLength,
  autoComplete,
  placeholder,
  ...field
}: TextFieldProps) => {
  const id = useId();
  return (
    <FieldFrame id={id} {...frameProps(field)}>
      <input
        {...controlProps(id, field, value, field.controlClassName ?? LINE)}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode={inputMode}
        readOnly={readOnly}
        maxLength={maxLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
      />
    </FieldFrame>
  );
};

interface TextAreaProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
}

export const TextArea = ({ value, onChange, rows = 5, placeholder, ...field }: TextAreaProps) => {
  const id = useId();
  return (
    <FieldFrame id={id} {...frameProps(field)}>
      <textarea
        {...controlProps(id, field, value, field.controlClassName ?? BOX)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        placeholder={placeholder}
      />
    </FieldFrame>
  );
};

export interface Option<T extends string | number> {
  value: T;
  label: string;
}

interface SelectProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
  options: Option<string>[];
  /** Label of an extra first option with the value ''; works as the placeholder. Pad the right (`pr-8`+) in `controlClassName` for the caret. */
  emptyLabel?: string;
  disabled?: boolean;
}

export const Select = ({ value, onChange, options, emptyLabel, disabled, ...field }: SelectProps) => {
  const id = useId();
  return (
    <FieldFrame id={id} {...frameProps(field)}>
      <div className="relative">
        <select
          {...controlProps(id, field, value, `appearance-none ${field.controlClassName ?? SELECT_LINE}`)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
        >
          {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <IconChevronDown
          size={16}
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text)]"
        />
      </div>
    </FieldFrame>
  );
};

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export const Checkbox = ({ label, checked, onChange }: CheckboxProps) => (
  <label className="inline-flex items-center gap-2 text-sm">
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      className="h-4 w-4 accent-[var(--accent)]"
    />
    {label}
  </label>
);

const LEGEND_CLASSES = {
  section: 'mb-4 text-xl font-semibold text-[var(--text-h)]',
  small: 'mb-2 font-semibold text-[var(--text-h)]',
  hidden: 'sr-only',
} as const;

export type FieldSetVariant = keyof typeof LEGEND_CLASSES;

interface FieldSetProps {
  legend: string;
  children: ReactNode;
  /**
   * How the legend looks: like a section title of a detail page (default), like a side heading
   * (e.g. "Adresse" next to the description), or only for screen readers (inside a titled row).
   */
  variant?: FieldSetVariant;
}

/** A titled group of fields, headed like a part of a detail page. */
export const FieldSet = ({ legend, children, variant = 'section' }: FieldSetProps) => (
  <fieldset className="flex min-w-0 flex-col gap-4">
    <legend className={LEGEND_CLASSES[variant]}>{legend}</legend>
    {children}
  </fieldset>
);
