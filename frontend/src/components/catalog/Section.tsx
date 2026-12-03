import { useId, type ReactNode } from 'react';

/** A titled part of a detail page. */
export const Section = ({ title, children }: { title: string; children: ReactNode }) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mt-10">
      <h2 id={headingId} className="mb-4 text-xl font-semibold text-[var(--text-h)]">
        {title}
      </h2>
      {children}
    </section>
  );
};
