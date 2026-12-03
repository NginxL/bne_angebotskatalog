import { IconBuildingCommunity } from '@tabler/icons-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAgents } from '../../api/agents';
import { createInstitution, deleteInstitutionLogo, updateInstitution, uploadInstitutionLogo } from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { useAsync } from '../../hooks/useAsync';
import { useSubmit } from '../../hooks/useSubmit';
import type { Session } from '../../store/slices/authSlice';
import { INSTITUTION_TYPE_LABELS, INSTITUTION_TYPES, isInstitutionType, type Institution } from '../../types';
import { isRedaktion } from '../../utils/permissions';
import { InstitutionDeleteButton } from '../catalog/InstitutionDeleteButton';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { AddressFields } from './AddressFields';
import { Select, TextArea, TextField } from './Fields';
import { FormFooter } from './FormFooter';
import { FormNotices } from './FormNotices';
import { HEADING_INPUT, TAG_SELECT } from './pageStyles';
import type { FormState } from './formState';
import { ImageUpload } from './ImageUpload';
import { LinkFields } from './LinkFields';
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
} from './values';

const TYPE_OPTIONS = INSTITUTION_TYPES.map((type) => ({ value: type, label: INSTITUTION_TYPE_LABELS[type] })).sort(
  (a, b) => a.label.localeCompare(b.label, 'de'),
);

type FieldErrors = Errors<'institution_type' | 'name' | 'description'>;

const LOGO_FALLBACK = <IconBuildingCommunity size={48} stroke={1.25} />;

interface InstitutionFormProps {
  /** null creates a new one. */
  institution: Institution | null;
  session: Session;
}

/** Create or edit an institution, laid out like its detail page. */
export const InstitutionForm = ({ institution, session }: InstitutionFormProps) => {
  const navigate = useNavigate();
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
      navigate(`/institutions/${saved.id}/edit`, { state: { created: true } satisfies FormState });
      return;
    }
    // Agents may not change the type (D5), so they don't send it
    await updateInstitution(institution.id, redaktion ? { ...body, institution_type: type } : body, token);
    navigate(`/institutions/${institution.id}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(!invalid, save);
  };

  return (
    <form noValidate onSubmit={onSubmit}>
      <FormNotices created="Die Institution ist angelegt. Jetzt können Sie ein Logo hochladen." />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {institution && redaktion ? (
          <ImageUpload
            label="Logo"
            previewClassName="h-28 w-28"
            fallback={LOGO_FALLBACK}
            imageUrl={logoUrl}
            onUpload={async (file) => setLogoUrl((await uploadInstitutionLogo(institution.id, file, token)).logo_url)}
            onRemove={async () => {
              await deleteInstitutionLogo(institution.id, token);
              setLogoUrl(null);
            }}
          />
        ) : (
          <div className="shrink-0 sm:w-28">
            <ImageWithFallback
              src={logoUrl}
              alt={institution ? `Logo von ${institution.name}` : ''}
              fallback={LOGO_FALLBACK}
              className="h-28 w-28 rounded-lg"
            />
            <p className="mt-2 text-xs">
              {institution ? 'Nur die Redaktion kann das Logo ändern.' : 'Das Logo können Sie nach dem Anlegen hochladen.'}
            </p>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <TextField
            label="Name"
            hideLabel
            placeholder="Neue Institution"
            required
            controlClassName={HEADING_INPUT}
            value={values.name}
            onChange={set('name')}
            error={attempted ? fieldErrors.name : undefined}
          />
          <div className="self-start">
            <Select
              label="Art der Institution"
              hideLabel
              required
              controlClassName={TAG_SELECT}
              value={values.institution_type}
              onChange={set('institution_type')}
              options={TYPE_OPTIONS}
              emptyLabel={institution ? undefined : 'Art der Institution wählen'}
              disabled={!redaktion}
              hint={redaktion ? undefined : 'Nur die Redaktion kann die Art ändern.'}
              error={attempted ? fieldErrors.institution_type : undefined}
            />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-[2fr_1fr]">
        <TextArea
          label="Beschreibung"
          hideLabel
          placeholder="Wer sind Sie, was machen Sie? Diese Beschreibung steht auf der Seite der Institution."
          required
          value={values.description}
          onChange={set('description')}
          rows={14}
          error={attempted ? fieldErrors.description : undefined}
        />
        <div className="flex flex-col gap-3">
          <AddressFields variant="small" value={address} onChange={setAddress} errors={attempted ? addressErrors : undefined} />
          <LinkFields variant="hidden" value={link} onChange={setLink} error={attempted ? linkError : undefined} />
        </div>
      </div>
      <FormFooter
        saving={saving}
        cancelTo={institution ? `/institutions/${institution.id}` : '/settings/institutions'}
        submitLabel={institution ? 'Speichern' : 'Anlegen'}
        invalid={attempted && invalid}
        submitError={error}
      >
        {institution && redaktion && <InstitutionDeleteButton institution={institution} offers={offers} agents={agents} />}
      </FormFooter>
    </form>
  );
};
