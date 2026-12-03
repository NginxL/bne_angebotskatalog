// Filters of the search results, kept in the URL next to `?search=`.
import { parseAmount } from '../components/form/values';
import {
  LOCATION_LABELS,
  LOCATIONS,
  OFFER_TYPE_LABELS,
  OFFER_TYPES,
  type Location,
  type Offer,
  type OfferType,
} from '../types';
import { routeId } from './routeId';

/** URL parameter of each filter. */
export const FILTER_PARAMS = {
  institution: 'institution',
  type: 'type',
  location: 'location',
  priceFrom: 'price_from',
  priceTo: 'price_to',
} as const;

export type FilterKey = keyof typeof FILTER_PARAMS;

/** The raw values, as the URL and the inputs hold them ('' = not set). */
export type FilterValues = Record<FilterKey, string>;

export const readFilterValues = (params: URLSearchParams): FilterValues => ({
  institution: params.get(FILTER_PARAMS.institution) ?? '',
  type: params.get(FILTER_PARAMS.type) ?? '',
  location: params.get(FILTER_PARAMS.location) ?? '',
  priceFrom: params.get(FILTER_PARAMS.priceFrom) ?? '',
  priceTo: params.get(FILTER_PARAMS.priceTo) ?? '',
});

/** A copy of `params` with one filter set, or removed when empty. */
export const withFilter = (params: URLSearchParams, key: FilterKey, value: string): URLSearchParams => {
  const next = new URLSearchParams(params);
  if (value) next.set(FILTER_PARAMS[key], value);
  else next.delete(FILTER_PARAMS[key]);
  return next;
};

/** A copy of `params` without any filter. */
export const withoutFilters = (params: URLSearchParams): URLSearchParams => {
  const next = new URLSearchParams(params);
  for (const name of Object.values(FILTER_PARAMS)) next.delete(name);
  return next;
};

export const hasFilters = (values: FilterValues): boolean => Object.values(values).some(Boolean);

/** A price bound that is set but not a valid amount. */
export const invalidPrice = (value: string): boolean => value.trim() !== '' && parseAmount(value) === null;

/** What an offer costs for the price filter: free offers cost 0. */
export const offerPrice = (offer: Offer): number => (offer.cost_type === 'paid' ? (offer.cost_amount ?? 0) : 0);

/** The offers that pass every set filter; invalid values filter nothing. */
export const filterOffers = (offers: Offer[], values: FilterValues): Offer[] => {
  const institution = routeId(values.institution);
  const priceFrom = parseAmount(values.priceFrom);
  const priceTo = parseAmount(values.priceTo);
  return offers.filter(
    (offer) =>
      (institution === null || offer.institution_id === institution) &&
      (!values.type || offer.offer_type === values.type) &&
      (!values.location || offer.locations.includes(values.location as Location)) &&
      (priceFrom === null || offerPrice(offer) >= priceFrom) &&
      (priceTo === null || offerPrice(offer) <= priceTo),
  );
};

/** The types and locations that occur in `offers`, in the order of their lists. */
export const filterOptions = (offers: Offer[]) => ({
  types: OFFER_TYPES.filter((type) => offers.some((offer) => offer.offer_type === type))
    .map((type: OfferType) => ({ value: type, label: OFFER_TYPE_LABELS[type] }))
    .sort((a, b) => a.label.localeCompare(b.label, 'de')),
  locations: LOCATIONS.filter((location) => offers.some((offer) => offer.locations.includes(location))).map(
    (location: Location) => ({ value: location, label: LOCATION_LABELS[location] }),
  ),
});
