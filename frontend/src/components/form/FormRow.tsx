import type { ReactNode } from 'react';

interface FormRowProps {
  /** Like the label of the fact the detail page shows here. */
  title: string;
  children: ReactNode;
}

/** A row of a form laid out like a fact of a detail page: the title left, the fields right. */
export const FormRow = ({ title, children }: FormRowProps) => (
  <div className="flex flex-col gap-2 border-b border-[var(--border)] py-3 sm:flex-row sm:gap-4">
    <div className="font-semibold text-[var(--text-h)] sm:w-48 sm:shrink-0 sm:pt-2">{title}</div>
    <div className="flex min-w-0 flex-1 flex-col gap-3">{children}</div>
  </div>
);
