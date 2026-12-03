import { ErrorMessage } from '../common/ErrorMessage';

interface FormErrorsProps {
  /** Some fields failed the checks in the browser. */
  invalid: boolean;
  /** Why the backend refused, already in German (`errorText`). */
  submitError: string | null;
}

export const FormErrors = ({ invalid, submitError }: FormErrorsProps) => {
  if (submitError) return <ErrorMessage title="Speichern fehlgeschlagen." message={submitError} />;
  if (invalid) return <ErrorMessage title="Noch nicht gespeichert." message="Bitte die markierten Felder prüfen." />;
  return null;
};
