/** Explains the amber border of required fields (`Fields.tsx`), once per form. */
export const RequiredNote = () => (
  <p className="flex items-center gap-2 text-sm">
    <span aria-hidden="true" className="inline-block h-4 w-6 shrink-0 rounded border-2 border-amber-500 dark:border-amber-400" />
    Felder mit farbigem Rahmen müssen ausgefüllt werden.
  </p>
);
