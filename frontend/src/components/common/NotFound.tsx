import { Link } from 'react-router-dom';
import { Page } from '../layout/Page';

interface NotFoundProps {
  message?: string;
}

/** A whole page for an unknown id or path. */
export const NotFound = ({ message = 'Diese Seite gibt es nicht.' }: NotFoundProps) => (
  <Page title="Nicht gefunden – BNE Angebotskatalog">
    <h1 className="mb-3 text-2xl font-semibold text-[var(--text-h)]">Nicht gefunden</h1>
    <p className="mb-6">{message}</p>
    <Link to="/" className="text-[var(--accent)] underline">
      Zur Startseite
    </Link>
  </Page>
);
