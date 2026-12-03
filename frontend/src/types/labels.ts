// German display texts for the values in enums.ts.
import type { CostType, InstitutionType, LinkType, Location, OfferType, RecurrenceUnit, Sdg } from './enums';

export const INSTITUTION_TYPE_LABELS: Record<InstitutionType, string> = {
  kita_vorschule: 'Kita / Vorschule',
  grundschule: 'Grundschule',
  schule: 'Schule',
  universität: 'Universität',
  verein: 'Verein',
  privates_unternehmen: 'Privates Unternehmen',
  städtisches_unternehmen: 'Städtisches Unternehmen',
  stiftung: 'Stiftung',
  städtische_organisation: 'Städtische Organisation',
  amt: 'Amt',
  ministerium: 'Ministerium',
  pflegeheim: 'Pflegeheim',
};

export const OFFER_TYPE_LABELS: Record<OfferType, string> = {
  workshop: 'Workshop',
  exkursion: 'Exkursion',
  mentoring: 'Mentoring',
  podiumsdiskussion: 'Podiumsdiskussion',
  ausstellung: 'Ausstellung',
  infostand: 'Infostand',
  projekttag: 'Projekttag',
  projektwoche: 'Projektwoche',
  kino: 'Kino',
  fortbildung: 'Fortbildung',
  ausleihbares_lernmaterial: 'Ausleihbares Lernmaterial',
  beratung: 'Beratung',
  arbeitsgruppe: 'Arbeitsgruppe',
};

export const LOCATION_LABELS: Record<Location, string> = {
  bei_euch: 'Bei euch',
  bei_uns: 'Bei uns',
  dritter_ort: 'An einem dritten Ort',
  online: 'Online',
};

/** "jede Woche" for interval 1, the plural for "alle 2 Wochen". */
export const RECURRENCE_UNIT_LABELS: Record<RecurrenceUnit, { every: string; plural: string }> = {
  woche: { every: 'jede Woche', plural: 'Wochen' },
  monat: { every: 'jeden Monat', plural: 'Monate' },
  jahr: { every: 'jedes Jahr', plural: 'Jahre' },
};

export const COST_TYPE_LABELS: Record<CostType, string> = {
  free: 'Kostenlos',
  paid: 'Kostenpflichtig',
};

export const LINK_TYPE_LABELS: Record<LinkType, string> = {
  website: 'Website',
  instagram: 'Instagram',
  mastodon: 'Mastodon',
  facebook: 'Facebook',
  twitter: 'Twitter',
};

/** The German short titles of the UN Sustainable Development Goals. */
export const SDG_LABELS: Record<Sdg, string> = {
  1: 'Keine Armut',
  2: 'Kein Hunger',
  3: 'Gesundheit und Wohlergehen',
  4: 'Hochwertige Bildung',
  5: 'Geschlechtergleichheit',
  6: 'Sauberes Wasser und Sanitäreinrichtungen',
  7: 'Bezahlbare und saubere Energie',
  8: 'Menschenwürdige Arbeit und Wirtschaftswachstum',
  9: 'Industrie, Innovation und Infrastruktur',
  10: 'Weniger Ungleichheiten',
  11: 'Nachhaltige Städte und Gemeinden',
  12: 'Nachhaltige/r Konsum und Produktion',
  13: 'Maßnahmen zum Klimaschutz',
  14: 'Leben unter Wasser',
  15: 'Leben an Land',
  16: 'Frieden, Gerechtigkeit und starke Institutionen',
  17: 'Partnerschaften zur Erreichung der Ziele',
};

// Target groups are free text (no lookup table); these are the values in use.
export const TARGET_GROUP_LABELS: Record<string, string> = {
  vorschulkinder: 'Vorschulkinder',
  grundschulkinder: 'Grundschulkinder',
  unterstufe: 'Unterstufe',
  oberstufe: 'Oberstufe',
  studierende: 'Studierende',
  lehrkräfte: 'Lehrkräfte',
  pädagogen: 'Pädagog:innen',
  schulleitung: 'Schulleitung',
  familien: 'Familien',
  ehrenamtliche: 'Ehrenamtliche',
};

/** Label of a target group; unknown values are shown with spaces and a capital letter. */
export const targetGroupLabel = (value: string): string => {
  const known = TARGET_GROUP_LABELS[value];
  if (known) return known;
  const text = value.replaceAll('_', ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
