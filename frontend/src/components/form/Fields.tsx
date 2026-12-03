import { useId, type HTMLInputTypeAttribute, type ReactNode } from 'react';

const CONTROL =
  'w-full rounded-md border bg-[var(--bg)] px-3 py-2 text-[var(--text-h)] focus:border-[var(--accent)] focus:outline-none ' +
  'read-only:opacity-70 disabled:opacity-70 aria-[invalid=true]:border-red-600';

interface FieldProps {
  label: string;
  /** Shown below the control, which is marked invalid. */
  error?: string;
  hint?: string;
  required?: boolean;
}

interface FieldFrameProps extends FieldProps {
  id: string;
  children: ReactNode;
}

const FieldFrame = ({ id, label, error, hint, required, children }: FieldFrameProps) => (
  <div className="flex flex-col gap-1">
    <label htmlFor={id} className="text-sm font-semibold text-[var(--text-h)]">
      {label}
      {required && <span aria-hidden="true"> *</span>}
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

/** Props that connect a control to its label, hint and error. */
const controlProps = (id: string, { error, hint, required }: FieldProps) => ({
  id,
  required,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
  className: `${CONTROL} ${error ? 'border-red-600' : 'border-[var(--border)]'}`,
});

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
    <FieldFrame id={id} {...field}>
      <input
        {...controlProps(id, field)}
        className={`${controlProps(id, field).className} h-11`}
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
}

export const TextArea = ({ value, onChange, rows = 5, ...field }: TextAreaProps) => {
  const id = useId();
  return (
    <FieldFrame id={id} {...field}>
      <textarea
        {...controlProps(id, field)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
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
  /** Label of an extra first option with the value ''. */
  emptyLabel?: string;
  disabled?: boolean;
}

export const Select = ({ value, onChange, options, emptyLabel, disabled, ...field }: SelectProps) => {
  const id = useId();
  return (
    <FieldFrame id={id} {...field}>
      <select
        {...controlProps(id, field)}
        className={`${controlProps(id, field).className} h-11`}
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

interface CheckboxGroupProps<T extends string | number> {
  legend: string;
  options: Option<T>[];
  values: T[];
  /** The checked values in the order of `options`. */
  onChange: (values: T[]) => void;
  error?: string;
}

export const CheckboxGroup = <T extends string | number>({
  legend,
  options,
  values,
  onChange,
  error,
}: CheckboxGroupProps<T>) => {
  const toggle = (value: T, checked: boolean) => {
    const next = new Set(values);
    if (checked) next.add(value);
    else next.delete(value);
    onChange(options.map((option) => option.value).filter((option) => next.has(option)));
  };
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold text-[var(--text-h)]">{legend}</legend>
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {options.map((option) => (
          <Checkbox
            key={option.value}
            label={option.label}
            checked={values.includes(option.value)}
            onChange={(checked) => toggle(option.value, checked)}
          />
        ))}
      </div>
      {error && <p className="text-sm text-red-700 dark:text-red-400">{error}</p>}
    </fieldset>
  );
};

/** A titled group of fields. */
export const FieldSet = ({ legend, children }: { legend: string; children: ReactNode }) => (
  <fieldset className="flex flex-col gap-4 rounded-lg border border-[var(--border)] p-4">
    <legend className="px-1 font-semibold text-[var(--text-h)]">{legend}</legend>
    {children}
  </fieldset>
);
