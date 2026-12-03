import type { Institution, Offer } from '../../types';
import { InstitutionCard } from './InstitutionCard';

interface InstitutionGridProps {
  institutions: Institution[];
  offers: Offer[];
}

/** All institutions by name, with their offer count. */
export const InstitutionGrid = ({ institutions, offers }: InstitutionGridProps) => {
  const shown = [...institutions].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const offerCounts = new Map<string, number>();
  for (const offer of offers) {
    offerCounts.set(offer.institution_id, (offerCounts.get(offer.institution_id) ?? 0) + 1);
  }

  return shown.length === 0 ? (
    <p>Keine Institutionen gefunden.</p>
  ) : (
    <ul className="grid gap-4 md:grid-cols-2">
      {shown.map((institution) => {
        const count = offerCounts.get(institution.id) ?? 0;
        return (
          <li key={institution.id}>
            <InstitutionCard institution={institution}>
              <p className="text-sm font-semibold">{count === 1 ? '1 Angebot' : `${count} Angebote`}</p>
            </InstitutionCard>
          </li>
        );
      })}
    </ul>
  );
};
