import { Link } from 'react-router-dom';

interface FormActionsProps {
  saving: boolean;
  cancelTo: string;
  submitLabel: string;
}

export const FormActions = ({ saving, cancelTo, submitLabel }: FormActionsProps) => (
  <div className="flex flex-wrap items-center gap-3">
    <button
      type="submit"
      disabled={saving}
      className="rounded-md bg-[var(--accent)] px-5 py-2 font-semibold text-white disabled:opacity-50"
    >
      {saving ? 'Wird gespeichert …' : submitLabel}
    </button>
    <Link to={cancelTo} className="underline">
      Abbrechen
    </Link>
  </div>
);
