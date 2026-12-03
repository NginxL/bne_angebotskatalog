// German display texts for offer values that need more than a label lookup.
import { COST_TYPE_LABELS, RECURRENCE_UNIT_LABELS, type Offer, type RecurrenceUnit } from '../types';

/** "45 Minuten", "1 Stunde", "1 Stunde 30 Minuten", "8 Stunden" */
export const durationLabel = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [];
  if (hours) parts.push(hours === 1 ? '1 Stunde' : `${hours} Stunden`);
  if (rest || !hours) parts.push(rest === 1 ? '1 Minute' : `${rest} Minuten`);
  return parts.join(' ');
};

/** "jede Woche", "alle 2 Monate", or null without a recurrence. */
export const recurrenceLabel = (interval: number | null, unit: RecurrenceUnit | null): string | null => {
  if (interval === null || unit === null) return null;
  const { every, plural } = RECURRENCE_UNIT_LABELS[unit];
  return interval === 1 ? every : `alle ${interval} ${plural}`;
};

/** "Kostenlos", or the amount with its unit: "3,50 € pro Person". */
export const costLabel = (offer: Pick<Offer, 'cost_type' | 'cost_amount' | 'cost_currency' | 'cost_unit'>): string => {
  if (offer.cost_type === 'free' || offer.cost_amount === null) return COST_TYPE_LABELS[offer.cost_type];
  const amount = new Intl.NumberFormat('de-DE', { style: 'currency', currency: offer.cost_currency })
    .format(offer.cost_amount);
  return offer.cost_unit ? `${amount} ${offer.cost_unit}` : amount;
};

/** "2 Personen", "5–25 Personen" */
export const participantsLabel = (min: number, max: number): string => {
  const people = max === 1 ? 'Person' : 'Personen';
  return min === max ? `${max} ${people}` : `${min}–${max} ${people}`;
};
