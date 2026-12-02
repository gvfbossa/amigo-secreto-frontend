import { expect, Page } from '@playwright/test';
import { Group, Participant, CreateGroupInput } from '../../src/app/core/models/api.models';
export const groupId = '12345678-1234-4234-8234-123456789abc';
export const adminToken = 'A'.repeat(43),
  individualToken = 'B'.repeat(43);
export const fixtureGroup: Group = {
  id: groupId,
  name: 'Natal da família e dos amigos',
  organizerName: 'Ana',
  description: 'Uma noite para reunir e celebrar.',
  eventDate: '2100-12-25',
  location: 'Salão da família',
  address: 'Rua São João, 10 — bloco B, São Paulo/SP',
  minGiftAmount: 50,
  maxGiftAmount: 100,
  status: 'OPEN',
  createdAt: '2026-12-02T12:00:00Z',
  drawnAt: null,
  participantCount: 3,
};
export const fixturePeople: Participant[] = [
  {
    id: 1,
    name: 'Maria Fernanda de Albuquerque',
    giftSuggestions: 'Livros e chocolate',
    createdAt: fixtureGroup.createdAt,
  },
  { id: 2, name: 'João Pedro', giftSuggestions: 'Café', createdAt: fixtureGroup.createdAt },
  { id: 3, name: 'Ana', giftSuggestions: null, createdAt: fixtureGroup.createdAt },
];
export interface MockState {
  group: Group;
  people: Participant[];
  key: string;
  missing: boolean;
  expired: boolean;
  loginExpires: string;
  requests: { method: string; path: string; body: unknown; authorization: string | undefined }[];
}
export async function mockApi(page: Page): Promise<MockState> {
  const state: MockState = {
    group: { ...fixtureGroup },
    people: [...fixturePeople],
    key: individualToken,
    missing: false,
    expired: false,
    loginExpires: '2100-01-01T00:00:00Z',
    requests: [],
  };
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname,
      method = req.method(),
      authorization = req.headers()['authorization'];
    const body: unknown = req.postData() ? req.postDataJSON() : null;
    state.requests.push({ method, path, body, authorization });
    let result: unknown,
      status = 200;
    if (path.endsWith('/admin/sessions') && method === 'POST') {
      status = 201;
      result = { accessToken: adminToken, tokenType: 'Bearer', expiresAt: state.loginExpires };
    } else if (state.missing) {
      status = 404;
      result = { code: 'NOT_FOUND', message: 'Grupo não encontrado', errors: [] };
    } else if (state.expired && path.includes('/admin')) {
      status = 401;
      result = { code: 'UNAUTHORIZED', errors: [] };
    } else if (path.endsWith('/me/result')) {
      if (authorization !== 'Bearer ' + state.key) {
        status = 401;
        result = { code: 'UNAUTHORIZED', errors: [] };
      } else
        result = {
          status: state.group.status,
          event: state.group,
          recipient:
            state.group.status === 'DRAWN' ? { name: 'João Pedro', giftSuggestions: 'Café' } : null,
        };
    } else if (path === '/api/v1/groups' && method === 'POST') {
      const input = body as CreateGroupInput;
      // Não devolver senha ou opt-in dentro de GroupResponse.
      const {
        name,
        organizerName,
        description,
        eventDate,
        location,
        address,
        minGiftAmount,
        maxGiftAmount,
      } = input;
      state.group = {
        ...fixtureGroup,
        name,
        organizerName,
        description,
        eventDate,
        location,
        address,
        minGiftAmount,
        maxGiftAmount,
        participantCount: input.organizerParticipant ? 1 : 0,
      };
      status = 201;
      result = {
        group: state.group,
        participationPath: '/api/v1/groups/' + groupId + '/participants',
        adminLoginPath: '/api/v1/groups/' + groupId + '/admin/sessions',
        organizerParticipant: input.organizerParticipant
          ? {
              participant: { ...fixturePeople[0], ...input.organizerParticipant },
              token: state.key,
            }
          : null,
      };
    } else if (path.endsWith('/token') && method === 'POST') {
      state.key = 'C'.repeat(43);
      result = { token: state.key };
    } else if (path.endsWith('/participants') && method === 'GET') result = state.people;
    else if (path.endsWith('/participants') && method === 'POST') {
      status = 201;
      result = { participant: { ...fixturePeople[0], ...(body as object) }, token: state.key };
    } else if (path.endsWith('/restrictions')) result = [{ id: 1, sourceId: 1, targetId: 2 }];
    else if (path.endsWith('/draw')) {
      state.group = { ...state.group, status: 'DRAWN' };
      result = state.group;
    } else if (method === 'PUT') {
      state.group = { ...state.group, ...(body as object) };
      result = state.group;
    } else result = state.group;
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(result) });
  });
  return state;
}
export async function fillCreation(page: Page, optIn = false) {
  await page.goto('/criar-grupo');
  await expect(page.locator('vite-error-overlay')).toHaveCount(0);
  await page.getByLabel('Nome do grupo').fill('Natal MEL');
  await page.getByLabel('Seu nome como organizador').fill('Ana');
  await page.getByLabel('Data do encontro').fill('2100-12-25');
  await page.getByLabel('Senha administrativa').fill('Aa1!abcd');
  if (optIn) await page.getByLabel('Também quero participar do amigo secreto').check();
}
export async function login(page: Page) {
  await page.goto('/grupos/' + groupId + '/admin/entrar');
  await page.getByLabel('Senha administrativa').fill('senha-legada');
  await page.getByRole('button', { name: 'Entrar no meu grupo', exact: true }).click();
  await page.locator('.dashboard-grid').waitFor();
}
