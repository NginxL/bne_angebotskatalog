import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { OfferCreatePage, OfferEditPage } from '../OfferFormPage';
import { getAuthConfig } from '../../api/auth';
import { getAgents } from '../../api/agents';
import { getInstitution } from '../../api/institutions';
import { createOffer, deleteOffer, deleteOfferImage, getOffer, updateOffer, uploadOfferImage } from '../../api/offers';
import { ApiError } from '../../api/request';
import { agent, authConfig, currentLocation, institution, me, offer, renderRoutes, uuid } from '../../test/utils';

jest.mock('../../api/auth');
jest.mock('../../api/agents');
jest.mock('../../api/institutions');
jest.mock('../../api/offers');

const AGENT = me({ agent_id: uuid(1), institution_id: uuid(1) });
const ROUTES = {
  '/institutions/:id/offers/new': <OfferCreatePage />,
  '/offers/:id/edit': <OfferEditPage />,
};

const EXISTING = offer({
  id: uuid(4),
  agent_id: uuid(2),
  image_url: '/public/o.png',
  timeframe_recurrence_interval: 1,
  timeframe_recurrence_unit: 'monat',
  cost_type: 'paid',
  cost_amount: 3.5,
  cost_unit: 'pro Person',
  target_groups: ['familien', 'senioren', 'azubis'],
  locations: ['online'],
  sdgs: [4],
  address: { ...institution().address, id: uuid(7), address_street: 'Zooallee 2' },
});

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(getAuthConfig).mockResolvedValue(authConfig());
  jest.mocked(getInstitution).mockResolvedValue(institution());
  jest.mocked(getAgents).mockResolvedValue([agent(), agent({ id: uuid(2), first_name: 'Ben', last_name: 'Muster' })]);
  jest.mocked(getOffer).mockResolvedValue(EXISTING);
});

const field = (name: string) => screen.getByRole('textbox', { name });
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const choose = (name: string, value: string) => fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });
/** Choose `name` in the "+" list of a `ChoicePicker` (`one` / `many`: its noun). */
const pick = (one: string, many: string, name: string) => {
  fireEvent.click(screen.getByRole('button', { name: `${one} hinzufügen` }));
  fireEvent.click(within(screen.getByRole('list', { name: `Weitere ${many}` })).getByRole('button', { name }));
};
const addOwnTargetGroup = (text: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Zielgruppe hinzufügen' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Andere Zielgruppe' }), { target: { value: text } });
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Andere Zielgruppe' }), { key: 'Enter' });
};
const chosen = (many: string) =>
  within(screen.getByRole('list', { name: `Gewählte ${many}` }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent)
    .filter(Boolean);

const openCreate = async () => {
  const result = renderRoutes(ROUTES, `/institutions/${uuid(1)}/offers/new`, AGENT);
  await result.authLoaded();
  await screen.findByRole('heading', { level: 1, name: 'Neues Angebot' });
  await waitFor(() => expect(screen.getByRole('option', { name: 'Ben Muster' })).toBeInTheDocument());
};

const fillRequired = () => {
  choose('Art des Angebots', 'exkursion');
  type('Name', 'Waldtag');
  type('Beschreibung', 'Ein Tag im Wald');
  type('Dauer in Minuten', '240');
  type('Mindestens', '5');
  type('Höchstens', '25');
};

describe('create', () => {
  test('an agent creates an offer with everything and lands on its edit form', async () => {
    jest.mocked(createOffer).mockResolvedValue(offer({ id: uuid(9) }));
    await openCreate();
    expect(screen.getByText('Umweltverein')).toBeInTheDocument();
    expect(screen.getByText('Ein Bild können Sie nach dem Anlegen hochladen.')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Betrag in Euro' })).not.toBeInTheDocument();

    fillRequired();
    choose('Ansprechperson', uuid(2));
    type('Wiederholung alle', '2');
    choose('Einheit', 'woche');
    type('Zeitlicher Hinweis', 'vormittags');
    choose('Kosten', 'paid');
    type('Betrag in Euro', '4,50');
    type('Pro', 'pro Kind');
    type('Hinweis zu den Kosten', 'Geschwister frei');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Das Angebot hat eine eigene Adresse' }));
    type('Straße und Hausnummer', 'Waldweg 1');
    type('Postleitzahl', '39114');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    await waitFor(() => expect(currentLocation()).toBe(`/offers/${uuid(9)}/edit (created)`));
    expect(await screen.findByText('Das Angebot ist angelegt. Jetzt können Sie ein Bild hochladen.')).toBeInTheDocument();
    expect(createOffer).toHaveBeenCalledWith(
      {
        institution_id: uuid(1),
        offer_type: 'exkursion',
        name: 'Waldtag',
        agent_id: uuid(2),
        description: 'Ein Tag im Wald',
        timeframe_duration_minutes: 240,
        timeframe_recurrence_interval: 2,
        timeframe_recurrence_unit: 'woche',
        timeframe_note: 'vormittags',
        cost_type: 'paid',
        cost_amount: 4.5,
        cost_unit: 'pro Kind',
        cost_note: 'Geschwister frei',
        min_participants: 5,
        max_participants: 25,
        locations: [],
        target_groups: [],
        sdgs: [],
        address: expect.objectContaining({ address_street: 'Waldweg 1', address_zip_code: '39114' }),
        link: null,
      },
      'access-token',
    );
  });

  test('the pickers send places, target groups (own ones too) and goals', async () => {
    jest.mocked(createOffer).mockResolvedValue(offer({ id: uuid(9) }));
    await openCreate();
    fillRequired();
    pick('Zielgruppe', 'Zielgruppen', 'Familien');
    pick('Zielgruppe', 'Zielgruppen', 'Grundschulkinder');
    addOwnTargetGroup(' Senioren ');
    addOwnTargetGroup('familien');
    expect(chosen('Zielgruppen')).toEqual(['Grundschulkinder', 'Familien', 'Senioren']);
    pick('Ort', 'Orte', 'An einem dritten Ort');
    pick('Nachhaltigkeitsziel', 'Nachhaltigkeitsziele', '15 Leben an Land');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    await waitFor(() => expect(createOffer).toHaveBeenCalled());
    expect(jest.mocked(createOffer).mock.calls[0][0]).toMatchObject({
      locations: ['dritter_ort'],
      target_groups: ['grundschulkinder', 'familien', 'Senioren'],
      sdgs: [15],
    });
  });

  test('a free offer without extras sends nulls', async () => {
    jest.mocked(createOffer).mockResolvedValue(offer({ id: uuid(9) }));
    await openCreate();
    fillRequired();
    choose('Kosten', 'paid');
    type('Betrag in Euro', '3');
    choose('Kosten', 'free');
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    await waitFor(() => expect(createOffer).toHaveBeenCalled());
    expect(jest.mocked(createOffer).mock.calls[0][0]).toMatchObject({
      agent_id: null,
      timeframe_recurrence_interval: null,
      timeframe_recurrence_unit: null,
      timeframe_note: null,
      cost_type: 'free',
      cost_amount: null,
      cost_unit: null,
      cost_note: null,
      target_groups: [],
      address: null,
    });
  });

  test('the checks mirror the database rules', async () => {
    await openCreate();
    type('Dauer in Minuten', '0');
    type('Wiederholung alle', '2');
    choose('Kosten', 'paid');
    type('Mindestens', '10');
    type('Höchstens', '5');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Das Angebot hat eine eigene Adresse' }));
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));

    expect(screen.getByRole('combobox', { name: 'Art des Angebots' })).toHaveAccessibleDescription('Bitte eine Art wählen.');
    expect(field('Name')).toHaveAccessibleDescription('Bitte ausfüllen.');
    expect(field('Dauer in Minuten')).toHaveAccessibleDescription('Bitte eine Dauer in Minuten (größer als 0) angeben.');
    expect(screen.getByRole('combobox', { name: 'Einheit' })).toHaveAccessibleDescription('Bitte eine Einheit wählen.');
    expect(field('Betrag in Euro')).toHaveAccessibleDescription('Bitte einen Betrag größer als 0 angeben, z. B. 3,50.');
    expect(field('Höchstens')).toHaveAccessibleDescription('Darf nicht kleiner als die Mindestzahl sein.');
    expect(field('Straße und Hausnummer')).toHaveAccessibleDescription('Bitte ausfüllen.');

    type('Wiederholung alle', '');
    choose('Einheit', 'jahr');
    expect(field('Wiederholung alle')).toHaveAccessibleDescription(/Bitte angeben, wie oft\./);
    type('Wiederholung alle', 'oft');
    expect(field('Wiederholung alle')).toHaveAccessibleDescription(/Bitte eine ganze Zahl größer als 0 angeben\./);
    type('Mindestens', '');
    type('Höchstens', '');
    expect(field('Mindestens')).toHaveAccessibleDescription('Bitte eine Zahl größer als 0 angeben.');
    expect(field('Höchstens')).toHaveAccessibleDescription('Bitte eine Zahl größer als 0 angeben.');
    type('Betrag in Euro', '0');
    expect(field('Betrag in Euro')).toHaveAttribute('aria-invalid', 'true');
    expect(createOffer).not.toHaveBeenCalled();
  });

  test('an agent of another institution may not add offers', async () => {
    const { authLoaded } = renderRoutes(ROUTES, `/institutions/${uuid(2)}/offers/new`, AGENT);
    await authLoaded();
    expect(screen.getByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
    expect(getInstitution).not.toHaveBeenCalled();
  });

  test('an invalid institution id is not found', async () => {
    const { authLoaded } = renderRoutes(ROUTES, '/institutions/x/offers/new', AGENT);
    await authLoaded();
    expect(screen.getByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  });

  test('an unknown institution is not found', async () => {
    jest.mocked(getInstitution).mockRejectedValue(new ApiError(404, 'Not Found'));
    const { authLoaded } = renderRoutes(ROUTES, `/institutions/${uuid(1)}/offers/new`, AGENT);
    await authLoaded();
    expect(await screen.findByText('Diese Institution gibt es nicht.')).toBeInTheDocument();
  });

  test('a refused agent is explained', async () => {
    jest.mocked(createOffer).mockRejectedValue(
      new ApiError(400, 'Bad Request', "Agent does not belong to the offer's institution"),
    );
    await openCreate();
    fillRequired();
    fireEvent.click(screen.getByRole('button', { name: 'Anlegen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Die Ansprechperson gehört nicht zu dieser Institution.');
  });
});

describe('edit', () => {
  const openEdit = async (user = AGENT) => {
    const result = renderRoutes(ROUTES, `/offers/${uuid(4)}/edit`, user);
    await result.authLoaded();
    return result;
  };

  test('starts with the stored values and saves them unchanged', async () => {
    jest.mocked(updateOffer).mockResolvedValue(EXISTING);
    await openEdit();
    expect(await screen.findByRole('heading', { level: 1, name: 'Angebot bearbeiten' })).toBeInTheDocument();
    expect(field('Betrag in Euro')).toHaveValue('3,50');
    expect(chosen('Zielgruppen')).toEqual(['Familien', 'Senioren', 'Azubis']);
    expect(chosen('Orte')).toEqual(['Online']);
    expect(screen.getByRole('checkbox', { name: 'Das Angebot hat eine eigene Adresse' })).toBeChecked();
    expect(field('Straße und Hausnummer')).toHaveValue('Zooallee 2');
    expect(
      within(screen.getByRole('list', { name: 'Gewählte Nachhaltigkeitsziele' })).getByRole('img', { name: 'SDG 4: Hochwertige Bildung' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abbrechen' })).toHaveAttribute('href', `/offers/${uuid(4)}`);

    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));

    await waitFor(() => expect(currentLocation()).toBe(`/offers/${uuid(4)}`));
    expect(updateOffer).toHaveBeenCalledWith(
      uuid(4),
      expect.objectContaining({
        agent_id: uuid(2),
        timeframe_recurrence_interval: 1,
        timeframe_recurrence_unit: 'monat',
        cost_amount: 3.5,
        target_groups: ['familien', 'senioren', 'azubis'],
        locations: ['online'],
        sdgs: [4],
        address: expect.objectContaining({ address_street: 'Zooallee 2' }),
      }),
      'access-token',
    );
  });

  test('removing the own address sends null', async () => {
    jest.mocked(updateOffer).mockResolvedValue(EXISTING);
    await openEdit();
    await screen.findByRole('heading', { level: 1, name: 'Angebot bearbeiten' });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Das Angebot hat eine eigene Adresse' }));
    expect(screen.queryByRole('group', { name: 'Adresse des Angebots' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    await waitFor(() => expect(updateOffer).toHaveBeenCalled());
    expect(jest.mocked(updateOffer).mock.calls[0][1]).toMatchObject({ address: null });
  });

  test('uploads and removes the image, and deletes the offer', async () => {
    jest.mocked(uploadOfferImage).mockResolvedValue({ ...EXISTING, image_url: '/public/neu.png' });
    jest.mocked(deleteOfferImage).mockResolvedValue(undefined);
    jest.mocked(deleteOffer).mockResolvedValue(undefined);
    await openEdit();
    await screen.findByRole('heading', { level: 1, name: 'Angebot bearbeiten' });

    const file = new File(['png'], 'b.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Bild ändern'), { target: { files: [file] } });
    expect(await screen.findByRole('img', { name: 'Bild: aktuelles Bild' })).toHaveAttribute('src', '/public/neu.png');
    expect(uploadOfferImage).toHaveBeenCalledWith(uuid(4), file, 'access-token');
    fireEvent.click(screen.getByRole('button', { name: 'Bild entfernen' }));
    expect(await screen.findByRole('img', { name: 'Bild: kein Bild' })).toBeInTheDocument();
    expect(deleteOfferImage).toHaveBeenCalledWith(uuid(4), 'access-token');

    fireEvent.click(screen.getByRole('button', { name: 'Angebot löschen' }));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Angebot löschen' }));
    await waitFor(() => expect(currentLocation()).toBe(`/institutions/${uuid(1)}`));
    expect(deleteOffer).toHaveBeenCalledWith(uuid(4), 'access-token');
  });

  test('an agent of another institution may not edit it', async () => {
    await openEdit(me({ agent_id: uuid(9), institution_id: uuid(2) }));
    expect(await screen.findByRole('heading', { name: 'Keine Berechtigung' })).toBeInTheDocument();
  });

  test('an invalid id is not found', async () => {
    const { authLoaded } = renderRoutes(ROUTES, '/offers/0/edit', AGENT);
    await authLoaded();
    expect(screen.getByText('Dieses Angebot gibt es nicht.')).toBeInTheDocument();
  });

  test('an unknown id is not found', async () => {
    jest.mocked(getOffer).mockRejectedValue(new ApiError(404, 'Not Found', 'Offer not found'));
    await openEdit();
    expect(await screen.findByText('Dieses Angebot gibt es nicht.')).toBeInTheDocument();
  });
});
