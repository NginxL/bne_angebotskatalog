import { IconPencil } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface EditActionsProps {
  /** Path of the edit form; no edit link without it. */
  editTo?: string;
  /** More actions, e.g. "Neues Angebot" or a `DeleteButton`. */
  children?: ReactNode;
}

export const ACTION_LINK =
  'inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-3 py-1.5 text-sm hover:border-[var(--accent)]';

/** Edit controls for users allowed to change the shown entity. */
export const EditActions = ({ editTo, children }: EditActionsProps) => {
  if (!editTo && !children) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {editTo && (
        <Link to={editTo} className={ACTION_LINK}>
          <IconPencil size={16} aria-hidden="true" />
          Bearbeiten
        </Link>
      )}
      {children}
    </div>
  );
};
