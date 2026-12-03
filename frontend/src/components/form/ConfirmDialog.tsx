import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ErrorMessage } from '../common/ErrorMessage';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** Shown in the dialog, e.g. why the action failed. */
  error?: string | null;
}

/** A modal question before a destructive action. Focus starts on "Abbrechen"; Escape cancels. */
export const ConfirmDialog = ({
  open,
  title,
  children,
  confirmLabel,
  onConfirm,
  onCancel,
  busy = false,
  error = null,
}: ConfirmDialogProps) => {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) cancelRef.current?.focus();
  }, [open]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !busy) onCancel();
        }}
        className="flex w-full max-w-lg flex-col gap-4 rounded-lg bg-[var(--bg)] p-6 shadow-xl"
      >
        <h2 id={titleId} className="text-lg font-semibold text-[var(--text-h)]">
          {title}
        </h2>
        <div className="text-sm">{children}</div>
        {error && <ErrorMessage title="Das hat nicht geklappt." message={error} />}
        <div className="flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-md border border-[var(--border)] px-4 py-2 text-sm disabled:opacity-50"
          >
            Abbrechen
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-md bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
