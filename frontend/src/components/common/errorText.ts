import { ApiError } from '../../api/request';

// The backend's fixed `detail` texts (prototype.md §4) in German
const DETAILS: Record<string, string> = {
  'Constraint violation': 'Die Angaben passen nicht zu den Regeln der Datenbank. Bitte die Eingaben prüfen.',
  "Agent does not belong to the offer's institution": 'Die Ansprechperson gehört nicht zu dieser Institution.',
  'Email already used by another agent': 'Diese E-Mail-Adresse hat schon eine andere Ansprechperson.',
  'Not allowed to edit this institution': 'Sie dürfen diese Institution nicht bearbeiten.',
  'Not allowed to edit this agent': 'Sie dürfen diese Ansprechperson nicht bearbeiten.',
  'Only the redaktion may change the institution type': 'Nur die Redaktion darf die Art der Institution ändern.',
  "Only the redaktion may change an agent's email or institution":
    'Nur die Redaktion darf E-Mail-Adresse und Institution einer Ansprechperson ändern.',
  'File too large (max 5 MB)': 'Die Datei ist zu groß (höchstens 5 MB).',
  'Only PNG, JPEG and WebP images are allowed': 'Nur PNG-, JPEG- und WebP-Bilder sind erlaubt.',
  'Institution not found': 'Diese Institution gibt es nicht.',
  'Offer not found': 'Dieses Angebot gibt es nicht.',
  'Agent not found': 'Diese Ansprechperson gibt es nicht.',
};

/** A German message for a failed API call. */
export const errorText = (error: unknown): string => {
  if (!(error instanceof ApiError)) {
    return 'Der Server ist nicht erreichbar. Bitte später noch einmal versuchen.';
  }
  const known = error.detail && DETAILS[error.detail];
  if (known) return known;
  if (error.status === 401) return 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.';
  if (error.status === 403) return 'Dafür fehlt Ihnen die Berechtigung.';
  if (error.status === 422) return `Die Angaben sind ungültig: ${error.message}`;
  if (error.status >= 500) return 'Der Server hat einen Fehler gemeldet. Bitte später noch einmal versuchen.';
  return error.message;
};
