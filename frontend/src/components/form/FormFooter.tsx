import type { ReactNode } from 'react';
import { FormActions } from './FormActions';
import { FormErrors } from './FormErrors';
import { RequiredNote } from './RequiredNote';

interface FormFooterProps {
  saving: boolean;
  cancelTo: string;
  submitLabel: string;
  /** Some fields failed the checks in the browser. */
  invalid: boolean;
  /** Why the backend refused, already in German. */
  submitError: string | null;
  /** More actions before cancel and submit, e.g. a `DeleteButton`. */
  children?: ReactNode;
}

/**
 * The bar at the bottom of the window, fixed like the header: why saving failed above,
 * the note on required fields left, the buttons right. Put it last in the `<form>`.
 */
export const FormFooter = ({ saving, cancelTo, submitLabel, invalid, submitError, children }: FormFooterProps) => (
  <>
    {/* Room so the bar never covers the end of the form */}
    <div aria-hidden="true" className="h-28" />
    <div className="fixed inset-x-0 bottom-0 z-10 border-t border-[var(--border)] bg-[var(--bg)]">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-6 py-3">
        <FormErrors invalid={invalid} submitError={submitError} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <RequiredNote />
          <FormActions saving={saving} cancelTo={cancelTo} submitLabel={submitLabel}>
            {children}
          </FormActions>
        </div>
      </div>
    </div>
  </>
);
