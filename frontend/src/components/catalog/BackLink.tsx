import { IconArrowLeft } from '@tabler/icons-react';
import { Link } from 'react-router-dom';

export const BackLink = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="mb-6 inline-flex items-center gap-1 text-sm hover:underline">
    <IconArrowLeft size={16} aria-hidden="true" />
    {children}
  </Link>
);
