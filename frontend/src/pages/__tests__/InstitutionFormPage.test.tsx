import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { InstitutionCreatePage, InstitutionEditPage } from '../InstitutionFormPage';
import { getAuthConfig } from '../../api/auth';
import { getAgents } from '../../api/agents';
import {
  createInstitution,
  deleteInstitutionLogo,
  getInstitution,
  updateInstitution,
  uploadInstitutionLogo,
} from '../../api/institutions';
import { getOffers } from '../../api/offers';
import { ApiError } from '../../api/request';
import { agent, authConfig, currentLocation, institution, me, offer, renderRoutes, uuid } from '../../test/utils';

jest.mock('../../api/auth');
jest.mock('../../api/agents');
jest.mock('../../api/institutions');
jest.mock('../../api/offers');

const REDAKTION = me({ is_redaktion: true, agent_id: null, institution_id: null });
const AGENT = me({ agent_id: uuid(1), institution_id: uuid(1) });

const ROUTES = {
  '/institutions/new': <InstitutionCreatePage />,
  '/institutions/:id/edit': <InstitutionEditPage />,
};

const EXISTING = institution({
  institution_type: 'verein',
  link: { id: uuid(4), link_type: 'website', value: 'https://umwelt.example.org' },
});

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getAuthConfig).mockResolvedValue(authConfig());
  jest.mocked(getInstitution).mockResolvedValue(EXISTING);
  jest.mocked(getOffers).mockResolvedValue([offer()]);
  jest.mocked(getAgents).mockResolvedValue([agent()]);
});

const field = (name: string) => screen.getByRole('textbox', { name });
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const save = (name = 'Speichern') => fireEvent.click(screen.getByRole('button', { name }));

describe('create', () => {
  test('the redaktion creates an institution and lands on its edit form', async () => {
    jest.mocked(createInstitution).mockResolvedValue(institution({ id: uuid(5) }));
    jest.mocked(getInstitution).mockResolvedValue(institution({ id: uuid(5) }));
    const { authLoaded } = renderRoutes(ROUTES, '/institutions/new', REDAKTION);
    await authLoaded();
    expect(screen.getByRole('heading', { level: 1, name: 'Neue Institution' })).toBeInTheDocument();
    expect(screen.getByText('Das Logo können Sie nach dem Anlegen hochladen.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abbrechen' })).toHaveAttribute('href', '/settings/institutions');

    fireEvent.change(screen.getByRole('combobox', { name: 'Art der Institution' }), { target: { value: 'stiftung' } });
    type('Name', ' Naturstiftung ');
    type('Beschreibung', 'Wir schützen Natur.');
    type('Straße und Hausnummer', 'Am Wald 3');
    type('Postleitzahl', '39108');
    type('Adresse', 'https://natur.example.org');
    save('Anlegen');

    await waitFor(() => expect(currentLocation()).toBe(`/institutions/${uuid(5)}/edit (created)`));
    expect(createInstitution).toHaveBeenCalledWith(
      {
        institution_type: 'stiftung',
        name: 'Naturstiftung',
        description: 'Wir schützen Natur.',
        address: {
          address_recipient: null,
          address_recipient_addition: null,
          address_street: 'Am Wald 3',
          address_city: 'Magdeburg',
          address_zip_code: '39108',
          address_accessible: false,
        },
        link: { link_type: 'website', value: 'https://natur.example.org' },
      },
      'access-token',
    );
    expect(await screen.findByText('Die Institution ist angelegt. Jetzt können Sie ein Logo hochladen.')).toBeInTheDocument();
  });

  test('shows the field errors only after the first attempt, and sends nothing', async () => {
    const { authLoaded } = renderRoutes(ROUTES, '/institutions/new', REDAKTION);
    await authLoaded();
    expect(screen.queryByText('Bitte ausfüllen.')).not.toBeInTheDocument();

    type('Adresse', 'natur.example.org');
    save('Anlegen');

    expect(screen.getByRole('alert')).toHaveTextContent('Bitte die markierten Felder prüfen.');
    expect(screen.getByRole('combobox', { name: 'Art der Institution' })).toHaveAccessibleDescription('Bitte eine Art wählen.');
    expect(field('Name')).toHaveAccessibleDescription('Bitte ausfüllen.');
    expect(field('Beschreibung')).toHaveAccessibleDescription('Bitte ausfüllen.');
    expect(field('Postleitzahl')).toHaveAccessibleDescription('Bitte eine fünfstellige Postleitzahl angeben.');
    expect(field('Adresse')).toHaveAccessibleDescription(/Bitte eine vollständige Adresse mit https:\/\/ angeben/);
    expect(createInstitution).not.toHaveBeenCalled();

    type('Name', 'Stiftung');
    expect(field('Name')).not.toHaveAttribute('aria-invalid');
  });

  test('an agent may not create institutions', async () => {
    const { authLoaded } = renderRoutes(ROUTES, '/institutions/new', AGENT);
    await authLoaded();
    expect(screen.getByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
  });

  test('shows why the backend refused, in German', async () => {
    jest.mocked(createInstitution).mockRejectedValue(new ApiError(400, 'Bad Request', 'Constraint violation'));
    const { authLoaded } = renderRoutes(ROUTES, '/institutions/new', REDAKTION);
    await authLoaded();
    fireEvent.change(screen.getByRole('combobox', { name: 'Art der Institution' }), { target: { value: 'amt' } });
    type('Name', 'Amt');
    type('Beschreibung', 'Ein Amt');
    type('Straße und Hausnummer', 'Platz 1');
    type('Postleitzahl', '39104');
    save('Anlegen');

    expect(await screen.findByRole('alert')).toHaveTextContent('Speichern fehlgeschlagen.');
    expect(screen.getByRole('alert')).toHaveTextContent('Die Angaben passen nicht zu den Regeln der Datenbank.');
    expect(screen.getByRole('button', { name: 'Anlegen' })).toBeEnabled();
  });
});

describe('edit', () => {
  test('an agent edits everything but the type, and does not send it', async () => {
    jest.mocked(updateInstitution).mockResolvedValue(EXISTING);
    const { authLoaded } = renderRoutes(ROUTES, `/institutions/${uuid(1)}/edit`, AGENT);
    await authLoaded();
    expect(await screen.findByRole('heading', { level: 1, name: 'Institution bearbeiten' })).toBeInTheDocument();
    const typeSelect = screen.getByRole('combobox', { name: 'Art der Institution' });
    expect(typeSelect).toBeDisabled();
    expect(typeSelect).toHaveValue('verein');
    expect(typeSelect).toHaveAccessibleDescription('Nur die Redaktion kann die Art ändern.');
    expect(field('Name')).toHaveValue('Umweltverein');
    expect(screen.getByRole('img', { name: 'Logo von Umweltverein' })).toBeInTheDocument();
    expect(screen.getByText('Nur die Redaktion kann das Logo ändern.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Logo hochladen')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Institution löschen' })).not.toBeInTheDocument();
    expect(getOffers).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Abbrechen' })).toHaveAttribute('href', `/institutions/${uuid(1)}`);

    type('Name', 'Umweltverein Magdeburg');
    type('Adresse', '');
    save();

    await waitFor(() => expect(currentLocation()).toBe(`/institutions/${uuid(1)}`));
    expect(updateInstitution).toHaveBeenCalledWith(
      uuid(1),
      {
        name: 'Umweltverein Magdeburg',
        description: 'Ein Verein',
        address: expect.objectContaining({ address_street: 'Gartenweg 1', address_accessible: true }),
        link: null,
      },
      'access-token',
    );
  });

  test('the redaktion also sends the type, and manages logo and deletion', async () => {
    jest.mocked(updateInstitution).mockResolvedValue(EXISTING);
    jest.mocked(uploadInstitutionLogo).mockResolvedValue(institution({ logo_url: '/public/neu.png' }));
    jest.mocked(deleteInstitutionLogo).mockResolvedValue(undefined);
    const { authLoaded } = renderRoutes(ROUTES, `/institutions/${uuid(1)}/edit`, REDAKTION);
    await authLoaded();
    await screen.findByRole('heading', { level: 1, name: 'Institution bearbeiten' });

    const file = new File(['png'], 'logo.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Logo hochladen'), { target: { files: [file] } });
    expect(await screen.findByRole('img', { name: 'Logo: aktuelles Bild' })).toHaveAttribute('src', '/public/neu.png');
    expect(uploadInstitutionLogo).toHaveBeenCalledWith(uuid(1), file, 'access-token');

    fireEvent.click(screen.getByRole('button', { name: 'Logo entfernen' }));
    expect(await screen.findByRole('img', { name: 'Logo: kein Bild' })).toBeInTheDocument();
    expect(deleteInstitutionLogo).toHaveBeenCalledWith(uuid(1), 'access-token');

    await waitFor(() => expect(getAgents).toHaveBeenCalledWith({ institution_id: uuid(1) }, 'access-token'));
    fireEvent.click(screen.getByRole('button', { name: 'Institution löschen' }));
    await waitFor(() =>
      expect(within(screen.getByRole('alertdialog')).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
        'Angebot „Kompost-Workshop“',
        'Ansprechperson Anna Beispiel',
      ]),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }));

    fireEvent.change(screen.getByRole('combobox', { name: 'Art der Institution' }), { target: { value: 'stiftung' } });
    save();
    await waitFor(() => expect(currentLocation()).toBe(`/institutions/${uuid(1)}`));
    expect(jest.mocked(updateInstitution).mock.calls[0][1]).toMatchObject({ institution_type: 'stiftung' });
  });

  test('an agent of another institution may not edit it, and nothing is loaded', async () => {
    const { authLoaded } = renderRoutes(ROUTES, `/institutions/${uuid(2)}/edit`, AGENT);
    await authLoaded();
    expect(screen.getByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
    expect(getInstitution).not.toHaveBeenCalled();
  });

  test('an invalid id is not found', async () => {
    const { authLoaded } = renderRoutes(ROUTES, '/institutions/abc/edit', REDAKTION);
    await authLoaded();
    expect(screen.getByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  });

  test('an unknown id is not found', async () => {
    jest.mocked(getInstitution).mockRejectedValue(new ApiError(404, 'Not Found', 'Institution not found'));
    const { authLoaded } = renderRoutes(ROUTES, `/institutions/${uuid(9)}/edit`, REDAKTION);
    await authLoaded();
    expect(await screen.findByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  });
});
