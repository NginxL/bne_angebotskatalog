import type { ReactNode } from 'react';

/** A field with the icon the agent card shows in front of the same value (mail, phone, …). */
export const WithIcon = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div className="flex items-start gap-2">
    <span aria-hidden="true" className="mt-3 shrink-0">
      {icon}
    </span>
    <div className="min-w-0 flex-1">{children}</div>
  </div>
);
