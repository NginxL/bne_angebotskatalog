import { Link } from 'react-router-dom';
import { Page } from '../layout/Page';

interface ForbiddenProps {
  message?: string;
}

/** A whole page for a user who may not see or change this. */
export const Forbidden = ({ message = 'Dafür fehlt Ihnen die Berechtigung.' }: ForbiddenProps) => (
  <Page title="Keine Berechtigung – BNE Angebotskatalog">
    <h1 className="mb-3 text-2xl font-semibold text-[var(--text-h)]">Keine Berechtigung</h1>
    <p className="mb-6">{message}</p>
    <Link to="/" className="text-[var(--accent)] underline">
      Zur Startseite
    </Link>
  </Page>
);
