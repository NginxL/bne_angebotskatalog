// Rows of the lookup tables in database/30_institutions-init.sql (institution_type,
// offer_type, location, ...), which is the source of truth. Target groups have no table.

export const INSTITUTION_TYPES = [
  'kita_vorschule',
  'grundschule',
  'schule',
  'universität',
  'verein',
  'privates_unternehmen',
  'städtisches_unternehmen',
  'stiftung',
  'städtische_organisation',
  'amt',
  'ministerium',
  'pflegeheim',
] as const;
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

export const isInstitutionType = (value: string): value is InstitutionType =>
  (INSTITUTION_TYPES as readonly string[]).includes(value);

export const LINK_TYPES = ['website', 'instagram', 'mastodon', 'facebook', 'twitter'] as const;
export type LinkType = (typeof LINK_TYPES)[number];

export const OFFER_TYPES = [
  'workshop',
  'exkursion',
  'mentoring',
  'podiumsdiskussion',
  'ausstellung',
  'infostand',
  'projekttag',
  'projektwoche',
  'kino',
  'fortbildung',
  'ausleihbares_lernmaterial',
  'beratung',
  'arbeitsgruppe',
] as const;
export type OfferType = (typeof OFFER_TYPES)[number];

export const LOCATIONS = ['bei_euch', 'bei_uns', 'dritter_ort', 'online'] as const;
export type Location = (typeof LOCATIONS)[number];

export const RECURRENCE_UNITS = ['woche', 'monat', 'jahr'] as const;
export type RecurrenceUnit = (typeof RECURRENCE_UNITS)[number];

export const COST_TYPES = ['free', 'paid'] as const;
export type CostType = (typeof COST_TYPES)[number];

export const SDGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17] as const;
export type Sdg = (typeof SDGS)[number];
