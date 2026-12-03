// Response shapes of the API: the `*Out` schemas in backend/app/models.py.
// Optional Pydantic fields arrive as `null`. Ids are UUIDs, lower case with hyphens.
import type { CostType, InstitutionType, LinkType, Location, OfferType, RecurrenceUnit, Sdg } from './enums';

// Addresses and links belong to one institution, agent or offer and are sent nested in it.
export interface Address {
  id: string;
  address_recipient: string | null;
  address_recipient_addition: string | null;
  address_street: string;
  address_city: string;
  address_zip_code: string;
  address_accessible: boolean;
}

export interface Link {
  id: string;
  link_type: LinkType;
  value: string;
}

export interface Institution {
  id: string;
  institution_type: InstitutionType;
  name: string;
  description: string;
  address_id: string;
  logo_url: string | null;
  link_id: string | null;
  address: Address;
  link: Link | null;
}

/** What everybody sees of an agent. */
export interface AgentPublic {
  id: string;
  institution_id: string;
  first_name: string;
  last_name: string;
  email: string;
  image_url: string | null;
  link_id: string | null;
  link: Link | null;
}

/** An agent as editors of its institution see it. */
export interface Agent extends AgentPublic {
  phone: string | null;
}

export interface Offer {
  id: string;
  institution_id: string;
  offer_type: OfferType;
  name: string;
  agent_id: string | null;
  image_url: string | null;
  description: string;
  address_id: string | null;
  timeframe_duration_minutes: number;
  timeframe_recurrence_interval: number | null;
  timeframe_recurrence_unit: RecurrenceUnit | null;
  timeframe_note: string | null;
  cost_type: CostType;
  cost_amount: number | null;
  cost_currency: 'EUR';
  cost_unit: string | null;
  cost_note: string | null;
  min_participants: number;
  max_participants: number;
  link_id: string | null;
  address: Address | null;
  link: Link | null;
  locations: Location[];
  target_groups: string[];
  sdgs: Sdg[];
}

/** One hit of POST /api/search/: an offer, best first. */
export interface SearchResult {
  offer_id: string;
  /** 0..1 */
  score: number;
  reason: string;
}

export interface SearchResponse {
  results: SearchResult[];
}
