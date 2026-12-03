import { useId, type ReactNode } from 'react';

interface SectionProps {
  title: string;
  children: ReactNode;
  /** The title only names the section for screen readers, when its content explains itself. */
  hideTitle?: boolean;
}

/** A titled part of a detail page. */
export const Section = ({ title, children, hideTitle = false }: SectionProps) => {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mt-10">
      <h2 id={headingId} className={hideTitle ? 'sr-only' : 'mb-4 text-xl font-semibold text-[var(--text-h)]'}>
        {title}
      </h2>
      {children}
    </section>
  );
};
