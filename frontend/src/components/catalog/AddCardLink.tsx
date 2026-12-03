import { IconPlus } from '@tabler/icons-react';
import { Link } from 'react-router-dom';

interface AddCardLinkProps {
  to: string;
  label: string;
  /** The size of the cards it stands next to, e.g. `w-72 min-h-72` for offer cards. */
  className: string;
}

/** A dashed card with a "+" at the end of a card list, linking to the form for a new one. */
export const AddCardLink = ({ to, label, className }: AddCardLinkProps) => (
  <Link
    to={to}
    className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[var(--border)] p-4 text-sm hover:border-[var(--accent)] hover:text-[var(--accent)] ${className}`}
  >
    <IconPlus size={32} stroke={1.5} aria-hidden="true" />
    {label}
  </Link>
);
