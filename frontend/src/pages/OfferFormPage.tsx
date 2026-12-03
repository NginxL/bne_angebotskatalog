import { useCallback, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { getAgents } from '../api/agents';
import { getInstitution } from '../api/institutions';
import { createOffer, deleteOffer, deleteOfferImage, getOffer, updateOffer, uploadOfferImage } from '../api/offers';
import { RequireAuth } from '../components/auth/RequireAuth';
import { Forbidden } from '../components/common/Forbidden';
import { Loaded } from '../components/common/Loaded';
import { NotFound } from '../components/common/NotFound';
import { Notice } from '../components/common/Notice';
import { AddressFields } from '../components/form/AddressFields';
import { DeleteButton } from '../components/form/DeleteButton';
import { Checkbox, CheckboxGroup, FieldSet, Select, TextArea, TextField } from '../components/form/Fields';
import { FormActions } from '../components/form/FormActions';
import { FormErrors } from '../components/form/FormErrors';
import { ImageUpload } from '../components/form/ImageUpload';
import { LinkFields } from '../components/form/LinkFields';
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
} from '../components/form/values';
import { Page } from '../components/layout/Page';
import { useAsync } from '../hooks/useAsync';
import { useSubmit } from '../hooks/useSubmit';
import type { Session } from '../store/slices/authSlice';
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
  type CostType,
  type Institution,
  type Location,
  type Offer,
  type OfferInput,
  type OfferType,
  type RecurrenceUnit,
  type Sdg,
} from '../types';
import { canEditInstitution } from '../utils/permissions';
import { routeId } from '../utils/routeId';
import type { CreatedState } from './InstitutionFormPage';

const OFFER_TYPE_OPTIONS = OFFER_TYPES.map((type) => ({ value: type, label: OFFER_TYPE_LABELS[type] })).sort((a, b) =>
  a.label.localeCompare(b.label, 'de'),
);
const UNIT_OPTIONS = RECURRENCE_UNITS.map((unit) => ({ value: unit, label: RECURRENCE_UNIT_LABELS[unit].plural }));
const COST_OPTIONS = COST_TYPES.map((type) => ({ value: type, label: COST_TYPE_LABELS[type] }));
const LOCATION_OPTIONS = LOCATIONS.map((location) => ({ value: location, label: LOCATION_LABELS[location] }));
const SDG_OPTIONS = SDGS.map((sdg) => ({ value: sdg, label: `${sdg} ${SDG_LABELS[sdg]}` }));
const TARGET_GROUP_OPTIONS = Object.entries(TARGET_GROUP_LABELS).map(([value, label]) => ({ value, label }));
const KNOWN_TARGET_GROUPS = new Set(Object.keys(TARGET_GROUP_LABELS));
// offer_target_group.target_group is VARCHAR(64)
const MAX_TARGET_GROUP_LENGTH = 64;

/** `/institutionen/:id/angebote/neu`: redaktion, or an agent of the institution. */
export const OfferCreatePage = () => {
  const institutionId = routeId(useParams().id);
  if (institutionId === null) return <NotFound message="Diese Institution gibt es nicht." />;
  return (
    <RequireAuth allowed={(me) => canEditInstitution(me, institutionId)}>
      {(session) => <OfferCreateLoader key={institutionId} institutionId={institutionId} session={session} />}
    </RequireAuth>
  );
};

const OfferCreateLoader = ({ institutionId, session }: { institutionId: string; session: Session }) => {
  const load = useCallback(() => getInstitution(institutionId), [institutionId]);
  return (
    <Loaded load={load} notFound="Diese Institution gibt es nicht." errorTitle="Die Institution konnte nicht geladen werden.">
      {(institution) => <OfferForm offer={null} institution={institution} session={session} />}
    </Loaded>
  );
};

/** `/angebote/:id/bearbeiten`: redaktion, or an agent of the offer's institution. */
export const OfferEditPage = () => {
  const id = routeId(useParams().id);
  if (id === null) return <NotFound message="Dieses Angebot gibt es nicht." />;
  return <RequireAuth>{(session) => <OfferEditLoader key={id} id={id} session={session} />}</RequireAuth>;
};

const OfferEditLoader = ({ id, session }: { id: string; session: Session }) => {
  const load = useCallback(
    async () => {
      const offer = await getOffer(id);
      return { offer, institution: await getInstitution(offer.institution_id) };
    },
    [id],
  );
  return (
    <Loaded load={load} notFound="Dieses Angebot gibt es nicht." errorTitle="Das Angebot konnte nicht geladen werden.">
      {({ offer, institution }) =>
        canEditInstitution(session.user, offer.institution_id) ? (
          <OfferForm offer={offer} institution={institution} session={session} />
        ) : (
          <Forbidden />
        )
      }
    </Loaded>
  );
};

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
  target_groups: offer?.target_groups.filter((group) => KNOWN_TARGET_GROUPS.has(group)) ?? [],
  other_target_groups: offer?.target_groups.filter((group) => !KNOWN_TARGET_GROUPS.has(group)).join(', ') ?? '',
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
  | 'other_target_groups'
>;

const otherTargetGroups = (text: string) =>
  text
    .split(',')
    .map((group) => group.trim())
    .filter(Boolean);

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
  if (otherTargetGroups(values.other_target_groups).some((group) => group.length > MAX_TARGET_GROUP_LENGTH)) {
    errors.other_target_groups = `Jede Zielgruppe darf höchstens ${MAX_TARGET_GROUP_LENGTH} Zeichen haben.`;
  }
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
    target_groups: [...new Set([...values.target_groups, ...otherTargetGroups(values.other_target_groups)])],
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

const OfferForm = ({ offer, institution, session }: OfferFormProps) => {
  const navigate = useNavigate();
  const created = (useLocation().state as CreatedState | null)?.created === true;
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
      navigate(`/angebote/${saved.id}/bearbeiten`, { state: { created: true } satisfies CreatedState });
      return;
    }
    await updateOffer(offer.id, body, token);
    navigate(`/angebote/${offer.id}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(!invalid, save);
  };

  const title = offer ? 'Angebot bearbeiten' : 'Neues Angebot';
  return (
    <Page title={`${title} – BNE Angebotskatalog`}>
      <h1 className="text-3xl font-semibold tracking-tight text-[var(--text-h)]">{title}</h1>
      <p className="mb-6">von {institution.name}</p>
      {created && (
        <div className="mb-6">
          <Notice>Das Angebot ist angelegt. Jetzt können Sie ein Bild hochladen.</Notice>
        </div>
      )}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldSet legend="Allgemeines">
          <Select
            label="Art des Angebots"
            required
            value={values.offer_type}
            onChange={set('offer_type')}
            options={OFFER_TYPE_OPTIONS}
            emptyLabel={offer ? undefined : 'Bitte wählen'}
            error={shownError('offer_type')}
          />
          <TextField label="Name" required value={values.name} onChange={set('name')} error={shownError('name')} />
          <TextArea
            label="Beschreibung"
            required
            rows={8}
            value={values.description}
            onChange={set('description')}
            error={shownError('description')}
          />
          <Select
            label="Ansprechperson"
            value={values.agent_id}
            onChange={set('agent_id')}
            options={agentOptions}
            emptyLabel="Keine"
          />
        </FieldSet>

        <FieldSet legend="Zeit">
          <TextField
            label="Dauer in Minuten"
            required
            inputMode="numeric"
            value={values.duration}
            onChange={set('duration')}
            error={shownError('duration')}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Wiederholung alle"
              inputMode="numeric"
              value={values.recurrence_interval}
              onChange={set('recurrence_interval')}
              hint="Leer lassen, wenn es sich nicht wiederholt."
              error={shownError('recurrence_interval')}
            />
            <Select
              label="Einheit"
              value={values.recurrence_unit}
              onChange={set('recurrence_unit')}
              options={UNIT_OPTIONS}
              emptyLabel="–"
              error={shownError('recurrence_unit')}
            />
          </div>
          <TextField label="Zeitlicher Hinweis" value={values.timeframe_note} onChange={set('timeframe_note')} />
        </FieldSet>

        <FieldSet legend="Kosten">
          <Select
            label="Kosten"
            value={values.cost_type}
            onChange={(value) => set('cost_type')(value as CostType)}
            options={COST_OPTIONS}
          />
          {values.cost_type === 'paid' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Betrag in Euro"
                required
                inputMode="decimal"
                value={values.cost_amount}
                onChange={set('cost_amount')}
                error={shownError('cost_amount')}
              />
              <TextField
                label="Pro"
                value={values.cost_unit}
                onChange={set('cost_unit')}
                placeholder="pro Person"
              />
            </div>
          )}
          <TextField label="Hinweis zu den Kosten" value={values.cost_note} onChange={set('cost_note')} />
        </FieldSet>

        <FieldSet legend="Teilnehmende">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Mindestens"
              required
              inputMode="numeric"
              value={values.min_participants}
              onChange={set('min_participants')}
              error={shownError('min_participants')}
            />
            <TextField
              label="Höchstens"
              required
              inputMode="numeric"
              value={values.max_participants}
              onChange={set('max_participants')}
              error={shownError('max_participants')}
            />
          </div>
          <CheckboxGroup
            legend="Zielgruppen"
            options={TARGET_GROUP_OPTIONS}
            values={values.target_groups}
            onChange={set('target_groups')}
          />
          <TextField
            label="Weitere Zielgruppen"
            value={values.other_target_groups}
            onChange={set('other_target_groups')}
            hint="Durch Komma getrennt."
            error={shownError('other_target_groups')}
          />
        </FieldSet>

        <FieldSet legend="Ort">
          <CheckboxGroup legend="Wo findet es statt?" options={LOCATION_OPTIONS} values={values.locations} onChange={set('locations')} />
          <Checkbox label="Das Angebot hat eine eigene Adresse" checked={hasAddress} onChange={setHasAddress} />
        </FieldSet>
        {hasAddress && (
          <AddressFields legend="Adresse des Angebots" value={address} onChange={setAddress} errors={attempted ? addressErrors : undefined} />
        )}

        <FieldSet legend="Nachhaltigkeitsziele">
          <CheckboxGroup legend="Welche Ziele unterstützt es?" options={SDG_OPTIONS} values={values.sdgs} onChange={set('sdgs')} />
        </FieldSet>

        <LinkFields value={link} onChange={setLink} error={attempted ? linkError : undefined} />

        {offer ? (
          <FieldSet legend="Bild">
            <ImageUpload
              label="Bild"
              imageUrl={imageUrl}
              onUpload={async (file) => setImageUrl((await uploadOfferImage(offer.id, file, token)).image_url)}
              onRemove={async () => {
                await deleteOfferImage(offer.id, token);
                setImageUrl(null);
              }}
            />
          </FieldSet>
        ) : (
          <p className="text-sm">Ein Bild können Sie nach dem Anlegen hochladen.</p>
        )}

        <FormErrors invalid={attempted && invalid} submitError={error} />
        <FormActions
          saving={saving}
          cancelTo={offer ? `/angebote/${offer.id}` : `/institutionen/${institution.id}`}
          submitLabel={offer ? 'Speichern' : 'Anlegen'}
        />
      </form>
      {offer && (
        <div className="mt-10 border-t border-[var(--border)] pt-6">
          <DeleteButton
            label="Angebot löschen"
            question={`„${offer.name}“ löschen?`}
            run={(authToken) => deleteOffer(offer.id, authToken)}
            redirectTo={`/institutionen/${institution.id}`}
          />
        </div>
      )}
    </Page>
  );
};
