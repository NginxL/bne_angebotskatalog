import { IconBuildingCommunity, IconPhoto } from '@tabler/icons-react';
import { useCallback, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAgents } from '../../api/agents';
import { createOffer, deleteOffer, deleteOfferImage, updateOffer, uploadOfferImage } from '../../api/offers';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import type { Session } from '../../store/slices/authSlice';
import {
  COST_TYPE_LABELS,
  COST_TYPES,
  LOCATION_LABELS,
  LOCATIONS,
  OFFER_TYPE_LABELS,
  OFFER_TYPES,
  RECURRENCE_UNIT_LABELS,
  RECURRENCE_UNITS,
  SDG_LABELS,
  SDGS,
  TARGET_GROUP_LABELS,
  targetGroupLabel,
  type CostType,
  type Institution,
  type Location,
  type Offer,
  type OfferInput,
  type OfferType,
  type RecurrenceUnit,
  type Sdg,
} from '../../types';
import { SdgIcon } from '../catalog/SdgIcon';
import { Section } from '../catalog/Section';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { AddressFields } from './AddressFields';
import { DeleteButton } from './DeleteButton';
import { ChoicePicker } from './ChoicePicker';
import { Checkbox, Select, TextArea, TextField } from './Fields';
import { FormFooter } from './FormFooter';
import { FormNotices } from './FormNotices';
import { FormRow } from './FormRow';
import { HEADING_INPUT, TAG_SELECT } from './pageStyles';
import type { FormState } from './formState';
import { ImageUpload } from './ImageUpload';
import { LinkFields } from './LinkFields';
import { withTargetGroup } from './targetGroups';
import {
  addressInput,
  addressValues,
  amountText,
  hasErrors,
  linkInput,
  linkValues,
  optionalText,
  parseAmount,
  parseInteger,
  REQUIRED,
  validateAddress,
  validateLink,
  type Errors,
} from './values';

const OFFER_TYPE_OPTIONS = OFFER_TYPES.map((type) => ({ value: type, label: OFFER_TYPE_LABELS[type] })).sort((a, b) =>
  a.label.localeCompare(b.label, 'de'),
);
const UNIT_OPTIONS = RECURRENCE_UNITS.map((unit) => ({ value: unit, label: RECURRENCE_UNIT_LABELS[unit].plural }));
const COST_OPTIONS = COST_TYPES.map((type) => ({ value: type, label: COST_TYPE_LABELS[type] }));
const LOCATION_OPTIONS = LOCATIONS.map((location) => ({ value: location, label: LOCATION_LABELS[location] }));
const TARGET_GROUP_OPTIONS = Object.entries(TARGET_GROUP_LABELS).map(([value, label]) => ({ value, label }));
const SDG_OPTIONS = SDGS.map((sdg) => ({ value: sdg, label: `${sdg} ${SDG_LABELS[sdg]}` }));
// offer_target_group.target_group is VARCHAR(64)
const MAX_TARGET_GROUP_LENGTH = 64;

const offerValues = (offer: Offer | null) => ({
  offer_type: offer?.offer_type ?? '',
  name: offer?.name ?? '',
  description: offer?.description ?? '',
  agent_id: offer?.agent_id ?? '',
  duration: offer ? String(offer.timeframe_duration_minutes) : '',
  recurrence_interval: offer?.timeframe_recurrence_interval ? String(offer.timeframe_recurrence_interval) : '',
  recurrence_unit: offer?.timeframe_recurrence_unit ?? '',
  timeframe_note: offer?.timeframe_note ?? '',
  cost_type: (offer?.cost_type ?? 'free') as CostType,
  cost_amount: amountText(offer?.cost_amount ?? null),
  cost_unit: offer?.cost_unit ?? '',
  cost_note: offer?.cost_note ?? '',
  min_participants: offer ? String(offer.min_participants) : '',
  max_participants: offer ? String(offer.max_participants) : '',
  locations: offer?.locations ?? ([] as Location[]),
  target_groups: offer?.target_groups ?? [],
  sdgs: offer?.sdgs ?? ([] as Sdg[]),
});

type OfferValues = ReturnType<typeof offerValues>;
type FieldErrors = Errors<
  | 'offer_type'
  | 'name'
  | 'description'
  | 'duration'
  | 'recurrence_interval'
  | 'recurrence_unit'
  | 'cost_amount'
  | 'min_participants'
  | 'max_participants'
>;

/** The client-side checks; they mirror the CHECK constraints of the offer table. */
const validate = (values: OfferValues): FieldErrors => {
  const errors: FieldErrors = {};
  if (!values.offer_type) errors.offer_type = 'Bitte eine Art wählen.';
  if (!values.name.trim()) errors.name = REQUIRED;
  if (!values.description.trim()) errors.description = REQUIRED;
  if (!parseInteger(values.duration)) errors.duration = 'Bitte eine Dauer in Minuten (größer als 0) angeben.';
  const interval = values.recurrence_interval.trim();
  if (interval && !parseInteger(interval)) {
    errors.recurrence_interval = 'Bitte eine ganze Zahl größer als 0 angeben.';
  } else if (interval && !values.recurrence_unit) {
    errors.recurrence_unit = 'Bitte eine Einheit wählen.';
  } else if (!interval && values.recurrence_unit) {
    errors.recurrence_interval = 'Bitte angeben, wie oft.';
  }
  if (values.cost_type === 'paid' && !parseAmount(values.cost_amount)) {
    errors.cost_amount = 'Bitte einen Betrag größer als 0 angeben, z. B. 3,50.';
  }
  const min = parseInteger(values.min_participants);
  const max = parseInteger(values.max_participants);
  if (!min) errors.min_participants = 'Bitte eine Zahl größer als 0 angeben.';
  if (!max) errors.max_participants = 'Bitte eine Zahl größer als 0 angeben.';
  else if (min && max < min) errors.max_participants = 'Darf nicht kleiner als die Mindestzahl sein.';
  return errors;
};

/** The request body; only called for valid values. */
const offerInput = (
  values: OfferValues,
  institutionId: string,
  address: OfferInput['address'],
  link: OfferInput['link'],
): OfferInput => {
  const paid = values.cost_type === 'paid';
  return {
    institution_id: institutionId,
    offer_type: values.offer_type as OfferType,
    name: values.name.trim(),
    agent_id: values.agent_id || null,
    description: values.description.trim(),
    timeframe_duration_minutes: parseInteger(values.duration)!,
    timeframe_recurrence_interval: parseInteger(values.recurrence_interval),
    timeframe_recurrence_unit: (values.recurrence_unit || null) as RecurrenceUnit | null,
    timeframe_note: optionalText(values.timeframe_note),
    cost_type: values.cost_type,
    cost_amount: paid ? parseAmount(values.cost_amount) : null,
    cost_unit: paid ? optionalText(values.cost_unit) : null,
    cost_note: optionalText(values.cost_note),
    min_participants: parseInteger(values.min_participants)!,
    max_participants: parseInteger(values.max_participants)!,
    locations: values.locations,
    target_groups: values.target_groups,
    sdgs: values.sdgs,
    address,
    link,
  };
};

interface OfferFormProps {
  /** null creates a new offer of `institution`. */
  offer: Offer | null;
  institution: Institution;
  session: Session;
}

/** Create or edit an offer, laid out like its detail page. */
export const OfferForm = ({ offer, institution, session }: OfferFormProps) => {
  const navigate = useNavigate();
  const { token } = session;

  const [values, setValues] = useState(() => offerValues(offer));
  const [hasAddress, setHasAddress] = useState(offer?.address != null);
  const [address, setAddress] = useState(addressValues(offer?.address ?? null));
  const [link, setLink] = useState(linkValues(offer?.link ?? null));
  const [imageUrl, setImageUrl] = useState(offer?.image_url ?? null);
  const { attempted, saving, error, submit } = useSubmit();

  const loadAgents = useCallback(() => getAgents({ institution_id: institution.id }, token), [institution.id, token]);
  const agentOptions = (useAsync(loadAgents).data ?? []).map((agent) => ({
    value: agent.id,
    label: `${agent.first_name} ${agent.last_name}`,
  }));

  const fieldErrors = validate(values);
  const addressErrors = hasAddress ? validateAddress(address) : {};
  const linkError = validateLink(link);
  const invalid = hasErrors(fieldErrors, addressErrors, { linkError });
  const shownError = (key: keyof FieldErrors) => (attempted ? fieldErrors[key] : undefined);

  const set =
    <K extends keyof OfferValues>(key: K) =>
    (value: OfferValues[K]) =>
      setValues((current) => ({ ...current, [key]: value }));

  const save = async () => {
    const body = offerInput(values, institution.id, hasAddress ? addressInput(address) : null, linkInput(link));
    if (!offer) {
      const saved = await createOffer(body, token);
      navigate(`/offers/${saved.id}/edit`, { state: { created: true } satisfies FormState });
      return;
    }
    await updateOffer(offer.id, body, token);
    navigate(`/offers/${offer.id}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(!invalid, save);
  };

  return (
    <form noValidate onSubmit={onSubmit}>
      <FormNotices created="Das Angebot ist angelegt. Jetzt können Sie ein Bild hochladen." />
      <div className="mb-6">
        {offer ? (
          <ImageUpload
            label="Bild"
            previewClassName="aspect-[21/9] w-full"
            imageUrl={imageUrl}
            onUpload={async (file) => setImageUrl((await uploadOfferImage(offer.id, file, token)).image_url)}
            onRemove={async () => {
              await deleteOfferImage(offer.id, token);
              setImageUrl(null);
            }}
          />
        ) : (
          <div className="flex aspect-[21/9] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--border)] text-sm">
            <IconPhoto size={32} stroke={1.5} aria-hidden="true" />
            Ein Bild können Sie nach dem Anlegen hochladen.
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="self-start">
          <Select
            label="Art des Angebots"
            hideLabel
            required
            controlClassName={TAG_SELECT}
            value={values.offer_type}
            onChange={set('offer_type')}
            options={OFFER_TYPE_OPTIONS}
            emptyLabel={offer ? undefined : 'Art des Angebots wählen'}
            error={shownError('offer_type')}
          />
        </div>
        <TextField
          label="Name"
          hideLabel
          placeholder="Neues Angebot"
          required
          controlClassName={HEADING_INPUT}
          value={values.name}
          onChange={set('name')}
          error={shownError('name')}
        />
        <div className="flex items-center gap-2">
          <ImageWithFallback
            src={institution.logo_url}
            alt=""
            fallback={<IconBuildingCommunity size={20} stroke={1.5} />}
            className="h-10 w-10 shrink-0 rounded"
          />
          <span>{institution.name}</span>
        </div>
      </div>

      <div className="mt-8">
        <TextArea
          label="Beschreibung"
          hideLabel
          placeholder="Was erwartet die Teilnehmenden? Diese Beschreibung steht auf der Seite des Angebots."
          required
          rows={8}
          value={values.description}
          onChange={set('description')}
          error={shownError('description')}
        />
      </div>

      <Section title="Auf einen Blick">
        <FormRow title="Dauer">
          <TextField
            label="Dauer in Minuten"
            hideLabel
            placeholder="Minuten, z. B. 90"
            required
            inputMode="numeric"
            value={values.duration}
            onChange={set('duration')}
            error={shownError('duration')}
          />
        </FormRow>
        <FormRow title="Rhythmus">
          <div className="grid gap-2 sm:grid-cols-2">
            <TextField
              label="Wiederholung alle"
              hideLabel
              placeholder="Alle … (leer: einmalig)"
              inputMode="numeric"
              value={values.recurrence_interval}
              onChange={set('recurrence_interval')}
              error={shownError('recurrence_interval')}
            />
            <Select
              label="Einheit"
              hideLabel
              value={values.recurrence_unit}
              onChange={set('recurrence_unit')}
              options={UNIT_OPTIONS}
              emptyLabel="Einheit"
              error={shownError('recurrence_unit')}
            />
          </div>
        </FormRow>
        <FormRow title="Zeitlicher Hinweis">
          <TextField
            label="Zeitlicher Hinweis"
            hideLabel
            placeholder="z. B. nur vormittags (optional)"
            value={values.timeframe_note}
            onChange={set('timeframe_note')}
          />
        </FormRow>
        <FormRow title="Kosten">
          <Select
            label="Kosten"
            hideLabel
            value={values.cost_type}
            onChange={(value) => set('cost_type')(value as CostType)}
            options={COST_OPTIONS}
          />
          {values.cost_type === 'paid' && (
            <div className="grid gap-2 sm:grid-cols-2">
              <TextField
                label="Betrag in Euro"
                hideLabel
                placeholder="Betrag in Euro, z. B. 3,50"
                required
                inputMode="decimal"
                value={values.cost_amount}
                onChange={set('cost_amount')}
                error={shownError('cost_amount')}
              />
              <TextField label="Pro" hideLabel placeholder="pro Person" value={values.cost_unit} onChange={set('cost_unit')} />
            </div>
          )}
          <TextField
            label="Hinweis zu den Kosten"
            hideLabel
            placeholder="Hinweis zu den Kosten (optional)"
            value={values.cost_note}
            onChange={set('cost_note')}
          />
        </FormRow>
        <FormRow title="Teilnehmende">
          <div className="grid grid-cols-2 gap-2">
            <TextField
              label="Mindestens"
              hideLabel
              placeholder="mindestens"
              required
              inputMode="numeric"
              value={values.min_participants}
              onChange={set('min_participants')}
              error={shownError('min_participants')}
            />
            <TextField
              label="Höchstens"
              hideLabel
              placeholder="höchstens"
              required
              inputMode="numeric"
              value={values.max_participants}
              onChange={set('max_participants')}
              error={shownError('max_participants')}
            />
          </div>
        </FormRow>
        <FormRow title="Ort">
          <ChoicePicker
            noun={{ one: 'Ort', many: 'Orte' }}
            options={LOCATION_OPTIONS}
            values={values.locations}
            onChange={set('locations')}
            labelOf={(location) => LOCATION_LABELS[location]}
          />
        </FormRow>
        <FormRow title="Zielgruppen">
          <ChoicePicker
            noun={{ one: 'Zielgruppe', many: 'Zielgruppen' }}
            options={TARGET_GROUP_OPTIONS}
            values={values.target_groups}
            onChange={set('target_groups')}
            labelOf={targetGroupLabel}
            custom={{
              label: 'Andere Zielgruppe',
              maxLength: MAX_TARGET_GROUP_LENGTH,
              add: (text) => set('target_groups')(withTargetGroup(values.target_groups, text)),
            }}
          />
        </FormRow>
        <FormRow title="Adresse">
          <Checkbox label="Das Angebot hat eine eigene Adresse" checked={hasAddress} onChange={setHasAddress} />
          {hasAddress && (
            <AddressFields
              legend="Adresse des Angebots"
              variant="hidden"
              value={address}
              onChange={setAddress}
              errors={attempted ? addressErrors : undefined}
            />
          )}
        </FormRow>
        <FormRow title="Mehr erfahren">
          <LinkFields variant="hidden" value={link} onChange={setLink} error={attempted ? linkError : undefined} />
        </FormRow>
      </Section>

      <Section title="Nachhaltigkeitsziele">
        <ChoicePicker
          noun={{ one: 'Nachhaltigkeitsziel', many: 'Nachhaltigkeitsziele' }}
          options={SDG_OPTIONS}
          values={values.sdgs}
          onChange={set('sdgs')}
          labelOf={(sdg) => `SDG ${sdg}: ${SDG_LABELS[sdg]}`}
          tile={(sdg) => <SdgIcon sdg={sdg} className="h-28 w-28 rounded text-2xl" />}
          optionIcon={(sdg) => <SdgIcon sdg={sdg} decorative className="h-8 w-8 shrink-0 rounded-sm text-xs" />}
        />
      </Section>

      <Section title="Ansprechperson">
        <div className="max-w-md">
          <Select
            label="Ansprechperson"
            hideLabel
            value={values.agent_id}
            onChange={set('agent_id')}
            options={agentOptions}
            emptyLabel="Keine Ansprechperson"
          />
        </div>
      </Section>
      <FormFooter
        saving={saving}
        cancelTo={offer ? `/offers/${offer.id}` : `/institutions/${institution.id}`}
        submitLabel={offer ? 'Speichern' : 'Anlegen'}
        invalid={attempted && invalid}
        submitError={error}
      >
        {offer && (
          <DeleteButton
            label="Angebot löschen"
            question={`„${offer.name}“ löschen?`}
            run={(authToken) => deleteOffer(offer.id, authToken)}
            redirectTo={`/institutions/${institution.id}`}
          />
        )}
      </FormFooter>
    </form>
  );
};
