import { useCallback, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { createAgent, deleteAgent, deleteAgentImage, getAgent, updateAgent, uploadAgentImage } from '../api/agents';
import { getInstitutions } from '../api/institutions';
import { RequireAuth } from '../components/auth/RequireAuth';
import { Forbidden } from '../components/common/Forbidden';
import { Loaded } from '../components/common/Loaded';
import { NotFound } from '../components/common/NotFound';
import { Notice } from '../components/common/Notice';
import { DeleteButton } from '../components/form/DeleteButton';
import { FieldSet, Select, TextField } from '../components/form/Fields';
import { FormActions } from '../components/form/FormActions';
import { FormErrors } from '../components/form/FormErrors';
import { ImageUpload } from '../components/form/ImageUpload';
import { LinkFields } from '../components/form/LinkFields';
import { hasErrors, linkInput, linkValues, optionalText, REQUIRED, validateLink, type Errors } from '../components/form/values';
import { Page } from '../components/layout/Page';
import { useSubmit } from '../hooks/useSubmit';
import type { Session } from '../store/slices/authSlice';
import type { Agent, AgentPublic, Institution } from '../types';
import { canEditAgent, isRedaktion } from '../utils/permissions';
import { routeId } from '../utils/routeId';
import type { CreatedState } from './InstitutionFormPage';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const byName = (a: Institution, b: Institution) => a.name.localeCompare(b.name, 'de');

/** `/institutionen/:id/agenten/neu`: redaktion only. */
export const AgentCreatePage = () => {
  const institutionId = routeId(useParams().id);
  if (institutionId === null) return <NotFound message="Diese Institution gibt es nicht." />;
  return (
    <RequireAuth allowed={isRedaktion}>
      {(session) => <AgentLoader key={`neu-${institutionId}`} institutionId={institutionId} session={session} />}
    </RequireAuth>
  );
};

/** `/agenten/:id/bearbeiten`: redaktion, or the agent themself. */
export const AgentEditPage = () => {
  const id = routeId(useParams().id);
  if (id === null) return <NotFound message="Diese Ansprechperson gibt es nicht." />;
  return (
    <RequireAuth allowed={(me) => canEditAgent(me, id)}>
      {(session) => <AgentLoader key={id} agentId={id} session={session} />}
    </RequireAuth>
  );
};

/** `/profil`: the logged-in agent's own row. */
export const ProfilePage = () => (
  <RequireAuth>
    {(session) =>
      session.user.agent_id === null ? (
        <Forbidden message="Ihr Konto ist keiner Ansprechperson zugeordnet. Bitte wenden Sie sich an die Redaktion." />
      ) : (
        <AgentLoader key={session.user.agent_id} agentId={session.user.agent_id} session={session} />
      )
    }
  </RequireAuth>
);

type AgentLoaderProps = { session: Session } & ({ agentId: string; institutionId?: never } | { agentId?: never; institutionId: string });

/** Loads the institutions (for the select) and, when editing, the agent. */
const AgentLoader = ({ agentId, institutionId, session }: AgentLoaderProps) => {
  const { token } = session;
  const load = useCallback(async () => {
    const [institutions, agent] = await Promise.all([
      getInstitutions(),
      agentId === undefined ? Promise.resolve(null) : getAgent(agentId, token),
    ]);
    return { institutions: institutions.sort(byName), agent };
  }, [agentId, token]);
  return (
    <Loaded
      load={load}
      notFound="Diese Ansprechperson gibt es nicht."
      errorTitle="Die Ansprechperson konnte nicht geladen werden."
    >
      {({ institutions, agent }) => {
        const targetInstitution = agent?.institution_id ?? institutionId;
        if (!institutions.some((institution) => institution.id === targetInstitution)) {
          return <NotFound message="Diese Institution gibt es nicht." />;
        }
        return (
          <AgentForm agent={agent} institutionId={targetInstitution!} institutions={institutions} session={session} />
        );
      }}
    </Loaded>
  );
};

type FieldErrors = Errors<'first_name' | 'last_name' | 'email'>;

interface AgentFormProps {
  /** null creates a new agent. */
  agent: Agent | AgentPublic | null;
  institutionId: string;
  institutions: Institution[];
  session: Session;
}

const AgentForm = ({ agent, institutionId, institutions, session }: AgentFormProps) => {
  const navigate = useNavigate();
  const created = (useLocation().state as CreatedState | null)?.created === true;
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
      navigate(`/agenten/${saved.id}/bearbeiten`, { state: { created: true } satisfies CreatedState });
      return;
    }
    // Agents may not change their email or institution (D8), so they don't send them
    const saved = await updateAgent(agent.id, redaktion ? { ...body, ...managed } : body, token);
    navigate(`/institutionen/${saved.institution_id}`);
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(!invalid, save);
  };

  const own = agent !== null && agent.id === user.agent_id;
  const title = !agent ? 'Neue Ansprechperson' : own ? 'Mein Profil' : 'Ansprechperson bearbeiten';
  const institutionOptions = institutions.map((institution) => ({ value: institution.id, label: institution.name }));
  return (
    <Page title={`${title} – BNE Angebotskatalog`}>
      <h1 className="mb-6 text-3xl font-semibold tracking-tight text-[var(--text-h)]">{title}</h1>
      {created && (
        <div className="mb-6">
          <Notice>Die Ansprechperson ist angelegt. Jetzt können Sie ein Foto hochladen.</Notice>
        </div>
      )}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        <FieldSet legend="Person">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Vorname"
              required
              value={values.first_name}
              onChange={set('first_name')}
              error={shownError('first_name')}
              autoComplete="given-name"
            />
            <TextField
              label="Nachname"
              required
              value={values.last_name}
              onChange={set('last_name')}
              error={shownError('last_name')}
              autoComplete="family-name"
            />
          </div>
          <TextField
            label="E-Mail-Adresse"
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
          <TextField
            label="Telefon"
            type="tel"
            inputMode="tel"
            value={values.phone}
            onChange={set('phone')}
            hint="Sehen nur die Redaktion und die Ansprechpersonen derselben Institution."
            autoComplete="tel"
          />
          <Select
            label="Institution"
            required
            value={values.institution_id}
            onChange={set('institution_id')}
            options={institutionOptions}
            disabled={!redaktion}
            hint={redaktion ? undefined : 'Nur die Redaktion kann die Institution ändern.'}
          />
        </FieldSet>
        <LinkFields value={link} onChange={setLink} error={attempted ? linkError : undefined} />
        {agent ? (
          <FieldSet legend="Foto">
            <ImageUpload
              label="Foto"
              round
              imageUrl={imageUrl}
              onUpload={async (file) => setImageUrl((await uploadAgentImage(agent.id, file, token)).image_url)}
              onRemove={async () => {
                await deleteAgentImage(agent.id, token);
                setImageUrl(null);
              }}
            />
          </FieldSet>
        ) : (
          <p className="text-sm">Ein Foto können Sie nach dem Anlegen hochladen.</p>
        )}
        <FormErrors invalid={attempted && invalid} submitError={error} />
        <FormActions
          saving={saving}
          cancelTo={`/institutionen/${institutionId}`}
          submitLabel={agent ? 'Speichern' : 'Anlegen'}
        />
      </form>
      {agent && redaktion && (
        <div className="mt-10 border-t border-[var(--border)] pt-6">
          <DeleteButton
            label="Ansprechperson löschen"
            question={`${agent.first_name} ${agent.last_name} löschen?`}
            run={(authToken) => deleteAgent(agent.id, authToken)}
            redirectTo={`/institutionen/${agent.institution_id}`}
          >
            <p>Ihre Angebote bleiben erhalten, haben danach aber keine Ansprechperson mehr.</p>
          </DeleteButton>
        </div>
      )}
    </Page>
  );
};
