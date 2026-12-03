import type { ReactNode } from 'react';
import { BackLink } from './BackLink';

interface PageTopBarProps {
  backTo: string;
  backLabel: string;
  /** Right of the back link on the same line, e.g. `EditActions`. */
  children?: ReactNode;
}

/** The first line of a page: the way back left, the edit controls right. */
export const PageTopBar = ({ backTo, backLabel, children }: PageTopBarProps) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
    <BackLink to={backTo}>{backLabel}</BackLink>
    {children}
  </div>
);
