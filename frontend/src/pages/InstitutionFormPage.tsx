import { useCallback, useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { getAgents } from '../api/agents';
import {
  createInstitution,
  deleteInstitutionLogo,
  getInstitution,
  updateInstitution,
  uploadInstitutionLogo,
} from '../api/institutions';
import { getOffers } from '../api/offers';
import { RequireAuth } from '../components/auth/RequireAuth';
import { InstitutionDeleteButton } from '../components/catalog/InstitutionDeleteButton';
import { Forbidden } from '../components/common/Forbidden';
import { Loaded } from '../components/common/Loaded';
import { NotFound } from '../components/common/NotFound';
import { Notice } from '../components/common/Notice';
import { AddressFields } from '../components/form/AddressFields';
import { FieldSet, Select, TextArea, TextField } from '../components/form/Fields';
import { FormActions } from '../components/form/FormActions';
import { FormErrors } from '../components/form/FormErrors';
import { ImageUpload } from '../components/form/ImageUpload';
import { LinkFields } from '../components/form/LinkFields';
import {
  addressInput,
  addressValues,
  hasErrors,
  linkInput,
  linkValues,
  REQUIRED,
  validateAddress,
  validateLink,
  type Errors,
} from '../components/form/values';
import { Page } from '../components/layout/Page';
import { useAsync } from '../hooks/useAsync';
import { useSubmit } from '../hooks/useSubmit';
import type { Session } from '../store/slices/authSlice';
import { INSTITUTION_TYPE_LABELS, INSTITUTION_TYPES, isInstitutionType, type Institution } from '../types';
import { canEditInstitution, isRedaktion } from '../utils/permissions';
import { routeId } from '../utils/routeId';

const TYPE_OPTIONS = INSTITUTION_TYPES.map((type) => ({ value: type, label: INSTITUTION_TYPE_LABELS[type] })).sort(
  (a, b) => a.label.localeCompare(b.label, 'de'),
);

/** Set by the create form when it opens the edit form of the new row. */
export interface CreatedState {
  created?: boolean;
}

/** `/institutionen/neu`: redaktion only. */
export const InstitutionCreatePage = () => (
  <RequireAuth allowed={isRedaktion}>{(session) => <InstitutionForm institution={null} session={session} />}</RequireAuth>
);

/** `/institutionen/:id/bearbeiten`: redaktion, or an agent of the institution. */
export const InstitutionEditPage = () => {
  const id = routeId(useParams().id);
  if (id === null) return <NotFound message="Diese Institution gibt es nicht." />;
  return <RequireAuth>{(session) => <InstitutionEditLoader key={id} id={id} session={session} />}</RequireAuth>;
};

const InstitutionEditLoader = ({ id, session }: { id: string; session: Session }) => {
  const load = useCallback(() => getInstitution(id), [id]);
  if (!canEditInstitution(session.user, id)) return <Forbidden />;
  return (
    <Loaded load={load} notFound="Diese Institution gibt es nicht." errorTitle="Die Institution konnte nicht geladen werden.">
      {(institution) => <InstitutionForm institution={institution} session={session} />}
    </Loaded>
  );
};

type FieldErrors = Errors<'institution_type' | 'name' | 'description'>;

interface InstitutionFormProps {
  /** null creates a new one. */
  institution: Institution | null;
  session: Session;
}

const InstitutionForm = ({ institution, session }: InstitutionFormProps) => {
  const navigate = useNavigate();
  const created = (useLocation().state as CreatedState | null)?.created === true;
  const { token, user } = session;
  const redaktion = isRedaktion(user);

  const [values, setValues] = useState({
    institution_type: institution?.institution_type ?? '',
    name: institution?.name ?? '',
    description: institution?.description ?? '',
  });
  const [address, setAddress] = useState(addressValues(institution?.address ?? null));
  const [link, setLink] = useState(linkValues(institution?.link ?? null));
  const [logoUrl, setLogoUrl] = useState(institution?.logo_url ?? null);
  const { attempted, saving, error, submit } = useSubmit();

  // The delete dialog names what goes with the institution
  const id = institution?.id;
  const loadOffers = useMemo(() => (redaktion && id ? () => getOffers({ institution_id: id }) : null), [redaktion, id]);
  const loadAgents = useMemo(() => (redaktion && id ? () => getAgents({ institution_id: id }, token) : null), [redaktion, id, token]);
  const offers = useAsync(loadOffers).data;
  const agents = useAsync(loadAgents).data;

  const fieldErrors: FieldErrors = {};
  if (!isInstitutionType(values.institution_type)) fieldErrors.institution_type = 'Bitte eine Art wählen.';
  if (!values.name.trim()) fieldErrors.name = REQUIRED;
  if (!values.description.trim()) fieldErrors.description = REQUIRED;
  const addressErrors = validateAddress(address);
  const linkError = validateLink(link);
  const invalid = hasErrors(fieldErrors, addressErrors, { linkError });

  const set = (key: keyof typeof values) => (value: string) => setValues({ ...values, [key]: value });

  const save = async () => {
    const body = {
      name: values.name.trim(),
      description: values.description.trim(),
      address: addressInput(address),
      link: linkInput(link),
    };
    // Validated above
    const type = values.institution_type as Institution['institution_type'];
    if (!institution) {
      const saved = await createInstitution({ ...body, institution_type: type }, token);
      navigate(`/institutionen/${saved.id}/bearbeiten`, { state: { created: true } satisfies CreatedState });
      return;
    }
    // Agents may not change the type (D5), so they don't send it
    await updateInstitution(institution.id, redaktion ? { ...body, institution_type: type } : body, token);
    navigate(`/institutionen/${institution.id}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(!invalid, save);
  };

  const title = institution ? 'Institution bearbeiten' : 'Neue Institution';
  return (
    <Page title={`${title} – BNE Angebotskatalog`}>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight text-[var(--text-h)]">{title}</h1>
      {created && (
        <div className="mb-6">
          <Notice>Die Institution ist angelegt. Jetzt können Sie ein Logo hochladen.</Notice>
        </div>
      )}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldSet legend="Allgemeines">
          <Select
            label="Art der Institution"
            required
            value={values.institution_type}
            onChange={set('institution_type')}
            options={TYPE_OPTIONS}
            emptyLabel={institution ? undefined : 'Bitte wählen'}
            disabled={!redaktion}
            hint={redaktion ? undefined : 'Nur die Redaktion kann die Art ändern.'}
            error={attempted ? fieldErrors.institution_type : undefined}
          />
          <TextField label="Name" required value={values.name} onChange={set('name')} error={attempted ? fieldErrors.name : undefined} />
          <TextArea
            label="Beschreibung"
            required
            value={values.description}
            onChange={set('description')}
            rows={8}
            error={attempted ? fieldErrors.description : undefined}
          />
        </FieldSet>
        <AddressFields value={address} onChange={setAddress} errors={attempted ? addressErrors : undefined} />
        <LinkFields value={link} onChange={setLink} error={attempted ? linkError : undefined} />
        {institution && redaktion && (
          <FieldSet legend="Logo">
            <ImageUpload
              label="Logo"
              imageUrl={logoUrl}
              onUpload={async (file) => setLogoUrl((await uploadInstitutionLogo(institution.id, file, token)).logo_url)}
              onRemove={async () => {
                await deleteInstitutionLogo(institution.id, token);
                setLogoUrl(null);
              }}
            />
          </FieldSet>
        )}
        {!institution && redaktion && <p className="text-sm">Das Logo können Sie nach dem Anlegen hochladen.</p>}
        <FormErrors invalid={attempted && invalid} submitError={error} />
        <FormActions
          saving={saving}
          cancelTo={institution ? `/institutionen/${institution.id}` : '/verwaltung'}
          submitLabel={institution ? 'Speichern' : 'Anlegen'}
        />
      </form>
      {institution && redaktion && (
        <div className="mt-10 border-t border-[var(--border)] pt-6">
          <InstitutionDeleteButton institution={institution} offers={offers} agents={agents} />
        </div>
      )}
    </Page>
  );
};
