import type { ReactNode } from 'react';

/** A success message. */
export const Notice = ({ children }: { children: ReactNode }) => (
  <div
    role="status"
    className="rounded-md border border-emerald-300 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
  >
    {children}
  </div>
);
