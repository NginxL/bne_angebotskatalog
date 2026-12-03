import { useEffect, type ReactNode } from "react";

interface PageProps {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}

export const Page = ({ title, description, children }: PageProps) => {
  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
      {description && <div className="mb-6 text-[var(--text)]">{description}</div>}

      {children ?? (
        <div className="mt-8 flex h-48 items-center justify-center rounded-md border border-dashed border-[var(--border)]">
          <span className="text-sm uppercase tracking-widest text-[var(--text)] opacity-60">
            In Vorbereitung
          </span>
        </div>
      )}
    </main>
  );
};
