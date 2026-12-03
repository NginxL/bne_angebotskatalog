import { IconTrash } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { useDelete } from '../../hooks/useDelete';
import { ConfirmDialog } from './ConfirmDialog';

interface DeleteButtonProps {
  label: string;
  /** Title of the confirmation. */
  question: string;
  /** What goes with it; "cannot be undone" is added. */
  children?: ReactNode;
  run: (authToken: string) => Promise<unknown>;
  /** Where to go after deleting. */
  redirectTo: string;
}

/** A delete button that asks first and shows a failure in the dialog. */
export const DeleteButton = ({ label, question, children, run, redirectTo }: DeleteButtonProps) => {
  const [open, setOpen] = useState(false);
  const removal = useDelete(run, redirectTo);
  const close = () => {
    setOpen(false);
    removal.reset();
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-700 hover:border-red-600 dark:border-red-900 dark:text-red-400"
      >
        <IconTrash size={16} aria-hidden="true" />
        {label}
      </button>
      <ConfirmDialog
        open={open}
        title={question}
        confirmLabel={label}
        onConfirm={() => void removal.remove()}
        onCancel={close}
        busy={removal.busy}
        error={removal.error}
      >
        {children}
        <p className="mt-2">Das lässt sich nicht rückgängig machen.</p>
      </ConfirmDialog>
    </>
  );
};
