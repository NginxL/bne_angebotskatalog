// Request bodies of the write endpoints: the `*Create` / `*Update` schemas in backend/app/models.py.
// Images aren't part of them; they go through the `…/logo` and `…/image` endpoints.
import type { CostType, InstitutionType, LinkType, Location, OfferType, RecurrenceUnit, Sdg } from './enums';

export interface AddressInput {
  address_recipient: string | null;
  address_recipient_addition: string | null;
  address_street: string;
  address_city: string;
  address_zip_code: string;
  address_accessible: boolean;
}

export interface LinkInput {
  link_type: LinkType;
  value: string;
}

export interface InstitutionInput {
  institution_type: InstitutionType;
  name: string;
  description: string;
  address: AddressInput;
  /** null removes the link on update. */
  link: LinkInput | null;
}

/** Agents may change everything but the type (prototype.md D5), so they leave it out. */
export type InstitutionUpdate = Partial<InstitutionInput>;

export interface OfferInput {
  institution_id: string;
  offer_type: OfferType;
  name: string;
  agent_id: string | null;
  description: string;
  timeframe_duration_minutes: number;
  timeframe_recurrence_interval: number | null;
  timeframe_recurrence_unit: RecurrenceUnit | null;
  timeframe_note: string | null;
  cost_type: CostType;
  cost_amount: number | null;
  cost_unit: string | null;
  cost_note: string | null;
  min_participants: number;
  max_participants: number;
  locations: Location[];
  target_groups: string[];
  sdgs: Sdg[];
  address: AddressInput | null;
  link: LinkInput | null;
}

export type OfferUpdate = Partial<OfferInput>;

export interface AgentInput {
  institution_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  link: LinkInput | null;
}

/** Agents editing themselves leave out `email` and `institution_id` (prototype.md D8). */
export type AgentUpdate = Partial<AgentInput>;
