import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { AgentCreatePage, AgentEditPage, ProfilePage } from '../AgentFormPage';
import { getAuthConfig } from '../../api/auth';
import { createAgent, deleteAgent, deleteAgentImage, getAgent, updateAgent, uploadAgentImage } from '../../api/agents';
import { getInstitutions } from '../../api/institutions';
import { ApiError } from '../../api/request';
import { agent, authConfig, currentLocation, institution, me, renderRoutes, uuid } from '../../test/utils';

jest.mock('../../api/auth');
jest.mock('../../api/agents');
jest.mock('../../api/institutions');

const REDAKTION = me({ is_redaktion: true, agent_id: null, institution_id: null });
const SELF = me({ agent_id: uuid(1), institution_id: uuid(1) });
const ROUTES = {
  '/institutionen/:id/agenten/neu': <AgentCreatePage />,
  '/agenten/:id/bearbeiten': <AgentEditPage />,
  '/profil': <ProfilePage />,
};

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getAuthConfig).mockResolvedValue(authConfig());
  jest.mocked(getInstitutions).mockResolvedValue([
    institution({ id: uuid(2), name: 'Zoo' }),
    institution({ id: uuid(1), name: 'Umweltverein' }),
  ]);
  jest.mocked(getAgent).mockResolvedValue(
    agent({ link: { id: uuid(3), link_type: 'mastodon', value: 'https://m.example/@anna' } }),
  );
});

const field = (name: string) => screen.getByRole('textbox', { name });
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });

const open = async (route: string, user = REDAKTION) => {
  const result = renderRoutes(ROUTES, route, user);
  await result.authLoaded();
  return result;
};

describe('create', () => {
  test('the redaktion creates an agent of the institution and lands on its edit form', async () => {
    jest.mocked(createAgent).mockResolvedValue(agent({ id: uuid(8) }));
    await open(`/institutionen/${uuid(1)}/agenten/neu`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Neue Ansprechperson' })).toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'Institution' });
    expect(select).toHaveValue(uuid(1));
    expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual(['Umweltverein', 'Zoo']);
    expect(screen.getByText('Ein Foto können Sie nach dem Anlegen hochladen.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ansprechperson löschen' })).not.toBeInTheDocument();

    type('Vorname', ' Clara ');
    type('Nachname', 'Neu');
    type('E-Mail-Adresse', ' Clara.Neu@Example.org ');
    type('Telefon', '0391 1234');
    fireEvent.change(select, { target: { value: uuid(2) } });
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    await waitFor(() => expect(currentLocation()).toBe(`/agenten/${uuid(8)}/bearbeiten (created)`));
    expect(createAgent).toHaveBeenCalledWith(
      {
        first_name: 'Clara',
        last_name: 'Neu',
        email: 'clara.neu@example.org',
        phone: '0391 1234',
        link: null,
        institution_id: uuid(2),
      },
      'access-token',
    );
    expect(await screen.findByText('Die Ansprechperson ist angelegt. Jetzt können Sie ein Foto hochladen.')).toBeInTheDocument();
  });

  test('checks names, email and link', async () => {
    await open(`/institutionen/${uuid(1)}/agenten/neu`);
    await screen.findByRole('heading', { level: 1, name: 'Neue Ansprechperson' });
    type('E-Mail-Adresse', 'anna@example');
    type('Adresse', 'ftp://x');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    expect(field('Vorname')).toHaveAccessibleDescription('Bitte ausfüllen.');
    expect(field('Nachname')).toHaveAccessibleDescription('Bitte ausfüllen.');
    expect(field('E-Mail-Adresse')).toHaveAccessibleDescription(/Bitte eine gültige E-Mail-Adresse angeben\./);
    expect(field('Adresse')).toHaveAccessibleDescription(/https:\/\//);
    expect(createAgent).not.toHaveBeenCalled();
  });

  test('a taken email is explained', async () => {
    jest.mocked(createAgent).mockRejectedValue(new ApiError(409, 'Conflict', 'Email already used by another agent'));
    await open(`/institutionen/${uuid(1)}/agenten/neu`);
    await screen.findByRole('heading', { level: 1, name: 'Neue Ansprechperson' });
    type('Vorname', 'Clara');
    type('Nachname', 'Neu');
    type('E-Mail-Adresse', 'anna@example.org');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Diese E-Mail-Adresse hat schon eine andere Ansprechperson.');
  });

  test('agents may not create agents', async () => {
    await open(`/institutionen/${uuid(1)}/agenten/neu`, SELF);
    expect(screen.getByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
  });

  test('an unknown institution is not found', async () => {
    await open(`/institutionen/${uuid(5)}/agenten/neu`);
    expect(await screen.findByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  });

  test('an invalid institution id is not found', async () => {
    await open('/institutionen/neu/agenten/neu');
    expect(screen.getByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  });
});

describe('edit', () => {
  test('an agent edits their own profile but not email and institution, and does not send them', async () => {
    jest.mocked(updateAgent).mockResolvedValue(agent());
    await open('/profil', SELF);
    expect(await screen.findByRole('heading', { level: 1, name: 'Mein Profil' })).toBeInTheDocument();
    expect(getAgent).toHaveBeenCalledWith(uuid(1), 'access-token');
    expect(field('E-Mail-Adresse')).toHaveAttribute('readonly');
    expect(field('E-Mail-Adresse')).toHaveAccessibleDescription(/nur die Redaktion kann sie ändern/);
    expect(screen.getByRole('combobox', { name: 'Institution' })).toBeDisabled();
    expect(field('Telefon')).toHaveValue('0391 0000-100');
    expect(screen.queryByRole('button', { name: 'Ansprechperson löschen' })).not.toBeInTheDocument();

    type('Telefon', '');
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(currentLocation()).toBe(`/institutionen/${uuid(1)}`));
    expect(updateAgent).toHaveBeenCalledWith(
      uuid(1),
      {
        first_name: 'Anna',
        last_name: 'Beispiel',
        phone: null,
        link: { link_type: 'mastodon', value: 'https://m.example/@anna' },
      },
      'access-token',
    );
  });

  test('the agent uploads and removes their photo', async () => {
    jest.mocked(uploadAgentImage).mockResolvedValue(agent({ image_url: '/public/ich.png' }));
    jest.mocked(deleteAgentImage).mockResolvedValue(undefined);
    await open(`/agenten/${uuid(1)}/bearbeiten`, SELF);
    await screen.findByRole('heading', { level: 1, name: 'Mein Profil' });

    const file = new File(['png'], 'ich.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Bild wählen'), { target: { files: [file] } });
    expect(await screen.findByRole('img', { name: 'Foto: aktuelles Bild' })).toHaveAttribute('src', '/public/ich.png');
    fireEvent.click(screen.getByRole('button', { name: 'Bild entfernen' }));
    expect(await screen.findByRole('img', { name: 'Foto: kein Bild' })).toBeInTheDocument();
    expect(deleteAgentImage).toHaveBeenCalledWith(uuid(1), 'access-token');
  });

  test('the redaktion moves an agent and may delete them', async () => {
    jest.mocked(updateAgent).mockResolvedValue(agent({ institution_id: uuid(2) }));
    jest.mocked(deleteAgent).mockResolvedValue(undefined);
    await open(`/agenten/${uuid(1)}/bearbeiten`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Ansprechperson bearbeiten' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ansprechperson löschen' }));
    expect(screen.getByRole('alertdialog', { name: 'Anna Beispiel löschen?' })).toHaveTextContent(
      'Ihre Angebote bleiben erhalten',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));

    fireEvent.change(screen.getByRole('combobox', { name: 'Institution' }), { target: { value: uuid(2) } });
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(currentLocation()).toBe(`/institutionen/${uuid(2)}`));
    expect(jest.mocked(updateAgent).mock.calls[0][1]).toMatchObject({ email: 'anna@example.org', institution_id: uuid(2) });
  });

  test('the redaktion deletes an agent', async () => {
    jest.mocked(deleteAgent).mockResolvedValue(undefined);
    await open(`/agenten/${uuid(1)}/bearbeiten`);
    await screen.findByRole('heading', { level: 1, name: 'Ansprechperson bearbeiten' });

    fireEvent.click(screen.getByRole('button', { name: 'Ansprechperson löschen' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Ansprechperson löschen' }));

    await waitFor(() => expect(currentLocation()).toBe(`/institutionen/${uuid(1)}`));
    expect(deleteAgent).toHaveBeenCalledWith(uuid(1), 'access-token');
  });

  test('a public agent row (no phone) starts with an empty phone', async () => {
    const { phone, ...publicAgent } = agent();
    expect(phone).not.toBeNull();
    jest.mocked(getAgent).mockResolvedValue(publicAgent);
    await open(`/agenten/${uuid(1)}/bearbeiten`);
    await screen.findByRole('heading', { level: 1, name: 'Ansprechperson bearbeiten' });
    expect(field('Telefon')).toHaveValue('');
  });

  test('a colleague may not edit another agent', async () => {
    await open(`/agenten/${uuid(2)}/bearbeiten`, SELF);
    expect(screen.getByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
    expect(getAgent).not.toHaveBeenCalled();
  });

  test('an unknown agent is not found', async () => {
    jest.mocked(getAgent).mockRejectedValue(new ApiError(404, 'Not Found', 'Agent not found'));
    await open(`/agenten/${uuid(7)}/bearbeiten`);
    expect(await screen.findByText('Diese Ansprechperson gibt es nicht.')).toBeInTheDocument();
  });

  test('an invalid agent id is not found', async () => {
    await open('/agenten/x/bearbeiten');
    expect(screen.getByText('Diese Ansprechperson gibt es nicht.')).toBeInTheDocument();
  });

  test('a profile needs an agent row', async () => {
    await open('/profil', me({ agent_id: null, institution_id: null }));
    expect(screen.getByText(/Ihr Konto ist keiner Ansprechperson zugeordnet/)).toBeInTheDocument();
  });
});
