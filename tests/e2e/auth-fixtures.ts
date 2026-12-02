import { Page, expect } from '@playwright/test';
import {
  AuthResponse,
  Group,
  Participant,
  CreateGroupInput,
} from '../../src/app/core/models/api.models';
export const groupId = '12345678-1234-4234-8234-123456789abc';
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
export const identity: AuthResponse = {
  user: {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Ana',
    email: 'ana@example.test',
    createdAt: fixtureGroup.createdAt,
  },
  expiresAt: '2100-01-01T00:00:00Z',
};
export const fixturePeople: Participant[] = [
  { id: 1, name: 'Ana', giftSuggestions: 'Livros', createdAt: fixtureGroup.createdAt },
  { id: 2, name: 'João Pedro', giftSuggestions: 'Café', createdAt: fixtureGroup.createdAt },
  {
    id: 3,
    name: 'Maria Fernanda de Albuquerque',
    giftSuggestions: 'Chocolate',
    createdAt: fixtureGroup.createdAt,
  },
];
export async function mockApi(page: Page, authenticated = true) {
  const state = {
    authenticated,
    identity: { ...identity, user: { ...identity.user } },
    member: false,
    owner: true,
    empty: false,
    missing: false,
    offline: false,
    group: { ...fixtureGroup },
    people: [...fixturePeople],
    restrictions: [] as { id: number; sourceId: number; targetId: number }[],
    requests: [] as {
      method: string;
      path: string;
      body: Record<string, unknown> | null;
      csrf: boolean;
      authorization: boolean;
    }[],
    nextCode: '',
    csrf: 'masked-before',
    bootstraps: 0,
  };
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname.slice('/api/v1'.length),
      method = req.method();
    const body = req.postData() ? (req.postDataJSON() as Record<string, unknown>) : null;
    state.requests.push({
      method,
      path,
      body,
      csrf: !!req.headers()['x-csrf-token'],
      authorization: !!req.headers()['authorization'],
    });
    let result: unknown = {},
      status = 200;
    if (state.offline) {
      await route.abort();
      return;
    }
    if (!['GET', 'OPTIONS'].includes(method) && req.headers()['x-csrf-token'] !== state.csrf) {
      status = 403;
      result = { code: 'CSRF_INVALID' };
    } else if (path === '/auth/csrf') {
      state.bootstraps++;
      result = { headerName: 'X-CSRF-TOKEN', token: state.csrf };
    } else if (path === '/auth/me' && method === 'GET') {
      status = state.authenticated ? 200 : 401;
      result = state.authenticated ? state.identity : { code: 'UNAUTHORIZED' };
    } else if (state.nextCode) {
      const code = state.nextCode;
      state.nextCode = '';
      status =
        (
          {
            INVALID_CREDENTIALS: 401,
            UNAUTHORIZED: 401,
            CSRF_INVALID: 403,
            FORBIDDEN: 403,
            NOT_PARTICIPATING: 403,
            EMAIL_UNAVAILABLE: 409,
            ALREADY_PARTICIPATING: 409,
            RATE_LIMITED: 429,
          } as Record<string, number>
        )[code] ?? 409;
      result = { code, errors: [] };
    } else if (path === '/auth/register' || path === '/auth/login') {
      state.authenticated = true;
      state.csrf = 'masked-after-' + state.bootstraps;
      status = path.endsWith('register') ? 201 : 200;
      result = identity;
    } else if (path === '/auth/logout') {
      state.authenticated = false;
      state.csrf = 'masked-out';
      status = 204;
      result = null;
    } else if (path === '/groups/' + groupId && method === 'GET') {
      status = state.missing ? 404 : 200;
      result = state.missing ? { code: 'NOT_FOUND' } : state.group;
    } else if (!state.authenticated) {
      status = 401;
      result = { code: 'UNAUTHORIZED' };
    } else if (path === '/auth/me' && method === 'PUT') {
      state.identity = {
        ...state.identity,
        user: {
          ...state.identity.user,
          name: String(body?.['name']).trim(),
          email: String(body?.['email']).trim().toLowerCase(),
        },
      };
      result = state.identity;
    } else if (path === '/groups/' + groupId + '/participants/me') {
      if (!state.member) {
        status = 403;
        result = { code: 'NOT_PARTICIPATING' };
      } else {
        if (method === 'PUT')
          state.people = [
            { ...state.people[0], giftSuggestions: body?.['giftSuggestions'] as string | null },
            ...state.people.slice(1),
          ];
        result = { ...state.people[0], name: state.identity.user.name };
      }
    } else if (path === '/me/groups')
      result = {
        administered: state.empty || !state.owner ? [] : [state.group],
        participating: state.empty || !state.member ? [] : [state.group],
      };
    else if (path === '/groups' && method === 'POST') {
      const input = body as unknown as CreateGroupInput;
      const { participate, giftSuggestions, ...event } = input;
      state.group = { ...fixtureGroup, ...event, participantCount: participate ? 1 : 0 };
      state.member = !!participate;
      state.owner = true;
      result = {
        group: state.group,
        participationPath: '/api/v1/groups/' + groupId + '/participants',
        organizerParticipant: participate
          ? { ...fixturePeople[0], giftSuggestions: giftSuggestions ?? null }
          : null,
      };
      status = 201;
    } else if (path.endsWith('/participants') && !path.includes('/admin') && method === 'POST') {
      if (state.member) {
        status = 409;
        result = { code: 'ALREADY_PARTICIPATING' };
      } else {
        state.member = true;
        state.group.participantCount++;
        result = { ...fixturePeople[0], giftSuggestions: body?.['giftSuggestions'] ?? null };
        status = 201;
      }
    } else if (path.endsWith('/result')) {
      if (!state.member) {
        status = 403;
        result = { code: 'NOT_PARTICIPATING' };
      } else
        result = {
          status: state.group.status,
          event: state.group,
          recipient:
            state.group.status === 'DRAWN' ? { name: 'João Pedro', giftSuggestions: 'Café' } : null,
        };
    } else if (path.includes('/admin') && !state.owner) {
      status = 403;
      result = { code: 'FORBIDDEN' };
    } else if (path.endsWith('/admin')) {
      if (method === 'PUT') state.group = { ...state.group, ...body };
      result = state.group;
    } else if (path.endsWith('/admin/participants')) result = state.people;
    else if (/\/admin\/participants\/\d+$/.test(path) && method === 'DELETE') {
      state.people = state.people.filter((p) => p.id !== Number(path.split('/').at(-1)));
      status = 204;
      result = null;
    } else if (path.endsWith('/restrictions')) {
      if (method === 'POST') {
        state.restrictions.push({
          id: state.restrictions.length + 1,
          sourceId: Number(body?.['sourceId']),
          targetId: Number(body?.['targetId']),
        });
        status = 201;
        result = state.restrictions.at(-1);
      } else result = state.restrictions;
    } else if (/\/restrictions\/\d+$/.test(path) && method === 'DELETE') {
      state.restrictions = state.restrictions.filter(
        (r) => r.id !== Number(path.split('/').at(-1)),
      );
      status = 204;
      result = null;
    } else if (path.endsWith('/draw')) {
      state.group.status = 'DRAWN';
      state.group.drawnAt = fixtureGroup.createdAt;
      result = state.group;
    } else {
      status = 404;
      result = { code: 'NOT_FOUND' };
    }
    await route.fulfill({
      status,
      headers: { 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '2' } : {}) },
      ...(status === 204 ? {} : { json: result }),
    });
  });
  return state;
}
export async function fillAccount(page: Page, register: boolean) {
  if (register) await page.getByLabel(/^Nome(?: \*)?$/).fill('Ana');
  await page.getByLabel(/^E-mail(?: \*)?$/).fill('ana@example.test');
  await page.getByLabel(/^Senha(?: \*)?$/).fill('Aa1!abcd');
  if (register) await page.getByLabel(/^Confirmação de senha(?: \*)?$/).fill('Aa1!abcd');
}
export async function fillCreation(page: Page, participate = false) {
  await page.goto('/criar-grupo');
  await page.getByLabel('Nome do grupo').fill('Natal de teste');
  await page.getByLabel('Data do encontro').fill('2100-12-25');
  if (participate) {
    await page.getByLabel('Também quero participar').check();
    await page.getByLabel('Sugestões de presentes').fill('Livros');
  }
}
export async function overflow(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
