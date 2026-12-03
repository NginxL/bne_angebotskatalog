import type { ReactNode } from 'react';

export const Tag = ({ children }: { children: ReactNode }) => (
  <span className="inline-block rounded-full bg-[var(--border)] px-2 py-0.5 text-xs text-[var(--text-h)]">
    {children}
  </span>
);
