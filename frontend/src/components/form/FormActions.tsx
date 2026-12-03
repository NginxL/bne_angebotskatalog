import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface FormActionsProps {
  saving: boolean;
  cancelTo: string;
  submitLabel: string;
  /** More actions before them, e.g. a `DeleteButton`. */
  children?: ReactNode;
}

/** The form's buttons, the main one last (rightmost). */
export const FormActions = ({ saving, cancelTo, submitLabel, children }: FormActionsProps) => (
  <div className="flex flex-wrap items-center justify-end gap-3">
    {children}
    <Link to={cancelTo} className="underline">
      Abbrechen
    </Link>
    <button
      type="submit"
      disabled={saving}
      className="rounded-md bg-[var(--accent)] px-5 py-2 font-semibold text-white disabled:opacity-50"
    >
      {saving ? 'Wird gespeichert …' : submitLabel}
    </button>
  </div>
);
