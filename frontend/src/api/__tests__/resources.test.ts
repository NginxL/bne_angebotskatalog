import {
  createInstitution,
  updateInstitution,
  deleteInstitution,
  deleteInstitutionLogo,
  getInstitution,
  getInstitutions,
  uploadInstitutionLogo,
} from '../institutions';
import { createOffer, deleteOffer, deleteOfferImage, getOffer, getOffers, updateOffer, uploadOfferImage } from '../offers';
import {
  createAgent,
  deleteAgent,
  deleteAgentImage,
  getAgent,
  getAgents,
  updateAgent,
  uploadAgentImage,
} from '../agents';
import { searchCatalog } from '../search';
import { exchangeCode, getAuthConfig, getMe } from '../auth';
import { agent, institution, jsonResponse, mockFetch, offer, uuid } from '../../test/utils';

const fetchMock = mockFetch();

beforeEach(() => fetchMock.mockReset());

const calledUrl = () => fetchMock.mock.calls[0][0];

test.each([
  ['getInstitutions()', () => getInstitutions(), '/api/institutions/', [institution()]],
  ['getInstitutions(page)', () => getInstitutions({ skip: 100, limit: 50 }), '/api/institutions/?skip=100&limit=50', []],
  ['getInstitution(uuid(7))', () => getInstitution(uuid(7)), `/api/institutions/${uuid(7)}`, institution({ id: uuid(7) })],
  ['getOffers()', () => getOffers(), '/api/offers/', [offer()]],
  ['getOffers(page)', () => getOffers({ limit: 5 }), '/api/offers/?limit=5', []],
  ['getOffer(uuid(3))', () => getOffer(uuid(3)), `/api/offers/${uuid(3)}`, offer({ id: uuid(3) })],
  ['getOffers(institution)', () => getOffers({ institution_id: uuid(4) }), `/api/offers/?institution_id=${uuid(4)}`, []],
  ['getAgents()', () => getAgents(), '/api/agents/', [agent()]],
  ['getAgents(institution)', () => getAgents({ institution_id: uuid(4), limit: 5 }), `/api/agents/?institution_id=${uuid(4)}&limit=5`, []],
  ['getAgent(uuid(2))', () => getAgent(uuid(2)), `/api/agents/${uuid(2)}`, agent({ id: uuid(2) })],
])('%s requests %s', async (_name, call, url, body) => {
  fetchMock.mockResolvedValue(jsonResponse(200, body));
  await expect(call()).resolves.toEqual(body);
  expect(calledUrl()).toBe(url);
});

test('reads send no token unless given', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, agent()));
  await getAgent(uuid(1));
  await getAgents({}, 'tok');
  expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  expect(fetchMock.mock.calls[1][1].headers).toMatchObject({ Authorization: 'Bearer tok' });
});

test.each([
  ['deleteInstitution', () => deleteInstitution(uuid(1), 'tok'), `/api/institutions/${uuid(1)}`],
  ['deleteInstitutionLogo', () => deleteInstitutionLogo(uuid(1), 'tok'), `/api/institutions/${uuid(1)}/logo`],
  ['deleteOffer', () => deleteOffer(uuid(2), 'tok'), `/api/offers/${uuid(2)}`],
  ['deleteOfferImage', () => deleteOfferImage(uuid(2), 'tok'), `/api/offers/${uuid(2)}/image`],
  ['deleteAgent', () => deleteAgent(uuid(3), 'tok'), `/api/agents/${uuid(3)}`],
  ['deleteAgentImage', () => deleteAgentImage(uuid(3), 'tok'), `/api/agents/${uuid(3)}/image`],
])('%s sends DELETE %s with the token', async (_name, call, url) => {
  fetchMock.mockResolvedValue({ ok: true, status: 204, statusText: 'No Content' });
  await expect(call()).resolves.toBeUndefined();
  expect(calledUrl()).toBe(url);
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'DELETE', headers: { Authorization: 'Bearer tok' } });
});

const file = new File(['png'], 'bild.png', { type: 'image/png' });

test.each([
  ['uploadInstitutionLogo', () => uploadInstitutionLogo(uuid(1), file, 'tok'), `/api/institutions/${uuid(1)}/logo`, institution()],
  ['uploadOfferImage', () => uploadOfferImage(uuid(2), file, 'tok'), `/api/offers/${uuid(2)}/image`, offer({ id: uuid(2) })],
  ['uploadAgentImage', () => uploadAgentImage(uuid(3), file, 'tok'), `/api/agents/${uuid(3)}/image`, agent({ id: uuid(3) })],
])('%s sends PUT %s with the file', async (_name, call, url, body) => {
  fetchMock.mockResolvedValue(jsonResponse(200, body));
  await expect(call()).resolves.toEqual(body);
  expect(calledUrl()).toBe(url);
  const init = fetchMock.mock.calls[0][1];
  expect(init).toMatchObject({ method: 'PUT', headers: { Authorization: 'Bearer tok' } });
  expect(init.body.get('file')).toBe(file);
});

test.each([
  ['createInstitution', () => createInstitution({ name: 'X' } as never, 'tok'), 'POST', '/api/institutions/'],
  ['updateInstitution', () => updateInstitution(uuid(1), { name: 'X' }, 'tok'), 'PUT', `/api/institutions/${uuid(1)}`],
  ['createOffer', () => createOffer({ name: 'X' } as never, 'tok'), 'POST', '/api/offers/'],
  ['updateOffer', () => updateOffer(uuid(2), { name: 'X' }, 'tok'), 'PUT', `/api/offers/${uuid(2)}`],
  ['createAgent', () => createAgent({ name: 'X' } as never, 'tok'), 'POST', '/api/agents/'],
  ['updateAgent', () => updateAgent(uuid(3), { name: 'X' } as never, 'tok'), 'PUT', `/api/agents/${uuid(3)}`],
])('%s sends %s %s with the JSON body and the token', async (_name, call, method, url) => {
  fetchMock.mockResolvedValue(jsonResponse(200, { id: uuid(1) }));
  await expect(call()).resolves.toEqual({ id: uuid(1) });
  expect(calledUrl()).toBe(url);
  expect(fetchMock.mock.calls[0][1]).toMatchObject({
    method,
    body: JSON.stringify({ name: 'X' }),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok' },
  });
});

test('searchCatalog posts the query', async () => {
  const body = { results: [{ offer_id: uuid(2), score: 1, reason: 'r' }] };
  fetchMock.mockResolvedValue(jsonResponse(200, body));
  await expect(searchCatalog('Ausflug')).resolves.toEqual(body);
  expect(calledUrl()).toBe('/api/search/');
  expect(fetchMock.mock.calls[0][1]).toMatchObject({ method: 'POST', body: JSON.stringify({ query: 'Ausflug' }) });
});

test('getAuthConfig', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, { enabled: false }));
  await expect(getAuthConfig()).resolves.toEqual({ enabled: false });
  expect(calledUrl()).toBe('/api/auth/config');
});

test('exchangeCode posts code and verifier', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, { access_token: 't' }));
  await exchangeCode('c', 'v');
  expect(calledUrl()).toBe('/api/auth/token');
  expect(fetchMock.mock.calls[0][1]).toMatchObject({
    method: 'POST',
    body: JSON.stringify({ code: 'c', code_verifier: 'v' }),
  });
});

test('getMe sends the bearer token', async () => {
  fetchMock.mockResolvedValue(jsonResponse(200, { email: 'a' }));
  await getMe('tok');
  expect(calledUrl()).toBe('/api/auth/me');
  expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ Authorization: 'Bearer tok' });
});
