import { IconBuildingCommunity, IconMail, IconPhone, IconUser } from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { createAgent, deleteAgent, deleteAgentImage, updateAgent, uploadAgentImage } from '../../api/agents';
import { useSubmit } from '../../hooks/useSubmit';
import type { Session } from '../../store/slices/authSlice';
import type { Agent, AgentPublic, Institution } from '../../types';
import { isRedaktion } from '../../utils/permissions';
import { ImageWithFallback } from '../common/ImageWithFallback';
import { DeleteButton } from './DeleteButton';
import { Select, TextField } from './Fields';
import { FormFooter } from './FormFooter';
import { FormNotices } from './FormNotices';
import type { FormState } from './formState';
import { ImageUpload } from './ImageUpload';
import { LinkFields } from './LinkFields';
import { WithIcon } from './WithIcon';
import { hasErrors, linkInput, linkValues, optionalText, REQUIRED, validateLink, type Errors } from './values';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldErrors = Errors<'first_name' | 'last_name' | 'email'>;

const PHOTO_FALLBACK = <IconUser size={40} stroke={1.5} />;

// The name, like the card's heading
const NAME_INPUT = 'h-10 rounded-md px-3 py-1 text-base font-semibold';

interface AgentFormProps {
  /** null creates a new agent. */
  agent: Agent | AgentPublic | null;
  institutionId: string;
  /** For the institution select, sorted. */
  institutions: Institution[];
  session: Session;
  /**
   * Stay here after saving changes, with a notice (`/settings/profile`); without it the form opens
   * the institution's page.
   */
  savedTo?: string;
}

/** Create or edit an agent, laid out like the agent's card on the detail pages. */
export const AgentForm = ({ agent, institutionId, institutions, session, savedTo }: AgentFormProps) => {
  const navigate = useNavigate();
  const { token, user } = session;
  const redaktion = isRedaktion(user);

  const [values, setValues] = useState({
    first_name: agent?.first_name ?? '',
    last_name: agent?.last_name ?? '',
    email: agent?.email ?? '',
    phone: (agent && 'phone' in agent ? agent.phone : null) ?? '',
    institution_id: institutionId,
  });
  const [link, setLink] = useState(linkValues(agent?.link ?? null));
  const [imageUrl, setImageUrl] = useState(agent?.image_url ?? null);
  const { attempted, saving, error, submit } = useSubmit();

  const fieldErrors: FieldErrors = {};
  if (!values.first_name.trim()) fieldErrors.first_name = REQUIRED;
  if (!values.last_name.trim()) fieldErrors.last_name = REQUIRED;
  if (!EMAIL.test(values.email.trim())) fieldErrors.email = 'Bitte eine gültige E-Mail-Adresse angeben.';
  const linkError = validateLink(link);
  const invalid = hasErrors(fieldErrors, { linkError });
  const shownError = (key: keyof FieldErrors) => (attempted ? fieldErrors[key] : undefined);

  const set = (key: keyof typeof values) => (value: string) => setValues({ ...values, [key]: value });

  const save = async () => {
    const body = {
      first_name: values.first_name.trim(),
      last_name: values.last_name.trim(),
      phone: optionalText(values.phone),
      link: linkInput(link),
    };
    const managed = { email: values.email.trim().toLowerCase(), institution_id: values.institution_id };
    if (!agent) {
      const saved = await createAgent({ ...body, ...managed }, token);
      navigate(`/agents/${saved.id}/edit`, { state: { created: true } satisfies FormState });
      return;
    }
    // Agents may not change their email or institution (D8), so they don't send them
    const saved = await updateAgent(agent.id, redaktion ? { ...body, ...managed } : body, token);
    if (savedTo) navigate(savedTo, { replace: true, state: { saved: true } satisfies FormState });
    else navigate(`/institutions/${saved.institution_id}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(!invalid, save);
  };

  const institutionOptions = institutions.map((institution) => ({ value: institution.id, label: institution.name }));
  return (
    <form noValidate onSubmit={onSubmit}>
      <FormNotices created="Die Ansprechperson ist angelegt. Jetzt können Sie ein Foto hochladen." />
      <div className="flex flex-col gap-4 rounded-lg border border-[var(--border)] p-4 sm:flex-row sm:items-start">
        {agent ? (
          <ImageUpload
            label="Foto"
            round
            fallback={PHOTO_FALLBACK}
            imageUrl={imageUrl}
            onUpload={async (file) => setImageUrl((await uploadAgentImage(agent.id, file, token)).image_url)}
            onRemove={async () => {
              await deleteAgentImage(agent.id, token);
              setImageUrl(null);
            }}
          />
        ) : (
          <div className="shrink-0 sm:w-28">
            <ImageWithFallback src={null} alt="" fallback={PHOTO_FALLBACK} className="h-24 w-24 rounded-full" />
            <p className="mt-2 text-xs">Ein Foto können Sie nach dem Anlegen hochladen.</p>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
          <div className="grid gap-2 sm:grid-cols-2">
            <TextField
              label="Vorname"
              hideLabel
              placeholder="Vorname"
              required
              controlClassName={NAME_INPUT}
              value={values.first_name}
              onChange={set('first_name')}
              error={shownError('first_name')}
              autoComplete="given-name"
            />
            <TextField
              label="Nachname"
              hideLabel
              placeholder="Nachname"
              required
              controlClassName={NAME_INPUT}
              value={values.last_name}
              onChange={set('last_name')}
              error={shownError('last_name')}
              autoComplete="family-name"
            />
          </div>
          <WithIcon icon={<IconMail size={16} />}>
            <TextField
              label="E-Mail-Adresse"
              hideLabel
              placeholder="E-Mail-Adresse"
              required
              type="email"
              inputMode="email"
              value={values.email}
              onChange={set('email')}
              readOnly={!redaktion}
              hint={
                redaktion
                  ? 'Mit dieser Adresse meldet sich die Person an. Sie ist öffentlich sichtbar.'
                  : 'Mit dieser Adresse melden Sie sich an; nur die Redaktion kann sie ändern.'
              }
              error={shownError('email')}
            />
          </WithIcon>
          <WithIcon icon={<IconPhone size={16} />}>
            <TextField
              label="Telefon"
              hideLabel
              placeholder="Telefon (optional)"
              type="tel"
              inputMode="tel"
              value={values.phone}
              onChange={set('phone')}
              hint="Sehen nur die Redaktion und die Ansprechpersonen derselben Institution."
              autoComplete="tel"
            />
          </WithIcon>
          <LinkFields variant="hidden" value={link} onChange={setLink} error={attempted ? linkError : undefined} />
          <WithIcon icon={<IconBuildingCommunity size={16} />}>
            <Select
              label="Institution"
              hideLabel
              required
              value={values.institution_id}
              onChange={set('institution_id')}
              options={institutionOptions}
              disabled={!redaktion}
              hint={redaktion ? undefined : 'Nur die Redaktion kann die Institution ändern.'}
            />
          </WithIcon>
        </div>
      </div>
      <FormFooter
        saving={saving}
        cancelTo={`/institutions/${institutionId}`}
        submitLabel={agent ? 'Speichern' : 'Anlegen'}
        invalid={attempted && invalid}
        submitError={error}
      >
        {agent && redaktion && (
          <DeleteButton
            label="Ansprechperson löschen"
            question={`${agent.first_name} ${agent.last_name} löschen?`}
            run={(authToken) => deleteAgent(agent.id, authToken)}
            redirectTo={`/institutions/${agent.institution_id}`}
          >
            <p>Ihre Angebote bleiben erhalten, haben danach aber keine Ansprechperson mehr.</p>
          </DeleteButton>
        )}
      </FormFooter>
    </form>
  );
};
