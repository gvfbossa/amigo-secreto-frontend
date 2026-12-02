import { test, expect } from '@playwright/test';
import { mockApi, fillCreation, login, groupId, individualToken, adminToken } from './mel-fixtures';
const historyKey = 'operacao-noel.admin-groups.v1';
test('MEL criação sem opt-in, valores opcionais, endereço e sucesso SVG', async ({ page }) => {
  const state = await mockApi(page);
  await fillCreation(page);
  await expect(page.getByLabel('Também quero participar do amigo secreto')).not.toBeChecked();
  await page.getByLabel('Endereço completo').fill('Rua A & B, 10 #andar');
  await page.getByLabel('Valor máximo do presente').fill('100,00');
  await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Seu grupo está pronto!' })).toBeVisible();
  const calls = state.requests.filter((r) => r.method === 'POST');
  expect(calls).toHaveLength(1);
  expect(calls[0].body).toMatchObject({
    minGiftAmount: null,
    maxGiftAmount: 100,
    address: 'Rua A & B, 10 #andar',
  });
  expect(Object.keys(calls[0].body as object)).not.toContain('giftAmount');
  expect(Object.keys(calls[0].body as object)).not.toContain('organizerParticipant');
  await expect(page.getByAltText('Grupo criado com sucesso: presente dourado')).toBeVisible();
  const admin = page.getByRole('link', { name: 'Acessar área administrativa' });
  expect(await admin.getAttribute('href')).toBe('/grupos/' + groupId + '/admin');
  await expect(page.getByRole('button', { name: 'Copiar link administrativo' })).toBeVisible();
  expect(state.requests.filter((r) => r.path.endsWith('/admin/sessions'))).toHaveLength(0);
});
test('MEL senha dinâmica Unicode/bytes, confirmação independente e telefone só local', async ({
  page,
}) => {
  const state = await mockApi(page);
  await fillCreation(page, true);
  await expect(page.getByLabel('Nome do participante')).toHaveValue('Ana');
  await page.getByLabel('Nome do participante').fill('Ana participante');
  await page.getByLabel('WhatsApp', { exact: false }).fill('(11) 99999-9999');
  await page.getByLabel('Senha administrativa').fill('Aa1!' + 'é'.repeat(35));
  await expect(page.getByRole('button', { name: 'Criar meu grupo', exact: true })).toBeDisabled();
  await page.getByLabel('Senha administrativa').fill('Aa1!' + 'é'.repeat(34));
  await expect(page.getByText('6 de 6 requisitos atendidos.')).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar senha', exact: true }).click();
  await expect(page.getByLabel('Senha administrativa')).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ocultar senha', exact: true }).click();
  await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
  await expect(page.locator('.organizer-individual')).toBeVisible();
  const sent = state.requests.find((r) => r.path === '/api/v1/groups')!.body as Record<
    string,
    unknown
  >;
  expect(sent['organizerParticipant']).toEqual({ name: 'Ana participante', giftSuggestions: null });
  expect(JSON.stringify(sent)).not.toContain('99999');
  expect(sent['participate']).toBeUndefined();
  expect(state.requests.filter((r) => r.path.endsWith('/participants'))).toHaveLength(0);
  const stored = await page.evaluate((key) => localStorage.getItem(key), historyKey);
  expect(JSON.parse(stored!)).toEqual([{ id: groupId, name: 'Natal MEL' }]);
  expect(stored).not.toContain('BBBB');
  expect(stored).not.toContain('99999');
  await page.getByRole('button', { name: 'Acessar meu amigo secreto', exact: true }).click();
  await expect(page.locator('.secret-stage')).toBeVisible();
  expect(state.requests.find((r) => r.path.endsWith('/me/result'))?.authorization).toBe(
    'Bearer ' + individualToken,
  );
});
test('MEL inscrição opcional, WhatsApp codificado e fragmento removido antes do Bearer', async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.addInitScript(() => {
    window.open = (url?: string | URL, target?: string, features?: string) => {
      (window as Window & { opened?: { url: string; target?: string; features?: string } }).opened =
        { url: String(url), target, features };
      return null;
    };
  });
  await page.goto('/grupos/' + groupId);
  await page.getByLabel('Nome do participante').fill('Ana');
  await page.getByRole('button', { name: 'Aceitar minha missão' }).click();
  await expect(page.getByRole('heading', { name: 'Participação confirmada!' })).toBeVisible();
  expect(state.requests.find((r) => r.method === 'POST')!.body).toEqual({
    name: 'Ana',
    giftSuggestions: null,
  });
  await page.getByRole('button', { name: 'Salvar no meu WhatsApp', exact: true }).click();
  await page.getByLabel('WhatsApp', { exact: false }).fill('+1 (415) 555-2671');
  await page.getByRole('button', { name: 'Abrir WhatsApp', exact: true }).click();
  const opened = await page.evaluate(
    () => (window as Window & { opened?: { url: string; features: string } }).opened!,
  );
  const url = new URL(opened.url);
  expect(url.origin).toBe('https://wa.me');
  expect(url.pathname).toBe('/14155552671');
  expect(url.searchParams.get('text')).toContain('Meu Amigo Secreto');
  expect(opened.features).toContain('noreferrer');
  const text = url.searchParams.get('text')!;
  expect(text).toContain('/meu-segredo#' + individualToken);
  expect(text).toContain('Não compartilhar');
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
  expect(await page.evaluate(() => Object.values(localStorage).join(''))).not.toContain(
    '14155552671',
  );
  await page.goto('/meu-segredo#' + individualToken);
  await expect(page.locator('.secret-stage')).toBeVisible();
  await expect(page).toHaveURL(/\/meu-segredo$/);
  const calls = state.requests.filter((r) => r.path.endsWith('/me/result'));
  expect(calls.at(-1)?.authorization).toBe('Bearer ' + individualToken);
  expect(calls.every((r) => !r.path.includes(individualToken))).toBe(true);
});
test('MEL chave revogada/inválida não expõe segredo e entrada manual permanece', async ({
  page,
}) => {
  const state = await mockApi(page);
  state.key = 'C'.repeat(43);
  await page.goto('/meu-segredo#' + individualToken);
  await expect(page.locator('.notice-error')).toBeVisible();
  await expect(page).toHaveURL(/\/meu-segredo$/);
  await expect(page.locator('body')).not.toContainText(individualToken);
  const calls = state.requests.length;
  await page.goto('/meu-segredo#%ZZ');
  await expect(page.getByText('Este link de acesso é inválido.', { exact: false })).toBeVisible();
  expect(state.requests.length).toBe(calls);
  await page.getByLabel('Chave privada do participante').fill(state.key);
  await page.getByRole('button', { name: 'Acessar meu segredo', exact: true }).click();
  await expect(page.locator('.secret-stage')).toBeVisible();
  await page.goto('/meu-segredo#key=' + state.key);
  await expect(page.locator('.secret-stage')).toBeVisible();
  await expect(page).toHaveURL(/\/meu-segredo$/);
});
test('MEL edição preserva faixa e endereço em PUT substitutivo e Maps é seguro', async ({
  page,
}) => {
  const state = await mockApi(page);
  await login(page);
  const maps = page.getByRole('link', { name: 'Ver no Google Maps' });
  expect(new URL((await maps.getAttribute('href'))!).searchParams.get('query')).toBe(
    state.group.address,
  );
  await expect(maps).toHaveAttribute('rel', 'noopener noreferrer');
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await expect(page.getByLabel('Endereço completo')).toHaveValue(state.group.address!);
  await page.getByLabel('Local do encontro').fill('Local atualizado');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.getByText('Informações do encontro atualizadas.')).toBeVisible();
  const put = state.requests.find((r) => r.method === 'PUT')!.body;
  expect(put).toMatchObject({
    minGiftAmount: 50,
    maxGiftAmount: 100,
    address: state.group.address,
    location: 'Local atualizado',
  });
  expect(Object.keys(put as object)).not.toContain('giftAmount');
});
test('MEL histórico desktop e mobile, sessão válida/expirada e remoção somente local', async ({
  page,
}) => {
  const state = await mockApi(page);
  await login(page);
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Administrar meus grupos' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Administrar meus grupos', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Administrar', exact: true }).click();
  await expect(page.locator('.dashboard-grid')).toBeVisible();
  expect(state.requests.filter((r) => r.path.endsWith('/admin')).at(-1)?.authorization).toBe(
    'Bearer ' + adminToken,
  );
  await page
    .getByRole('navigation', { name: 'Navegação principal' })
    .getByRole('link', { name: 'Administrar meus grupos' })
    .click();
  await page.clock.setFixedTime(new Date('2101-01-01T00:00:00Z'));
  await page.getByRole('button', { name: 'Administrar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Olá, organizador.' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page
    .getByRole('navigation', { name: 'Navegação móvel' })
    .getByRole('link', { name: 'Administrar meus grupos' })
    .click();
  await page.getByRole('button', { name: /Remover .* do histórico/ }).click();
  await expect(page.getByRole('heading', { name: 'Sua próxima missão começa aqui' })).toBeVisible();
  expect(state.requests.some((r) => r.method === 'DELETE')).toBe(false);
});
test('MEL histórico não elimina grupo em 404/falha e storage indisponível não quebra', async ({
  page,
}) => {
  const state = await mockApi(page);
  await page.addInitScript(
    ({ key, id }) => localStorage.setItem(key, JSON.stringify([{ id, name: 'Grupo conhecido' }])),
    { key: historyKey, id: groupId },
  );
  state.missing = true;
  await page.goto('/meus-grupos');
  await page.getByRole('button', { name: 'Administrar', exact: true }).click();
  await expect(page.getByText('Este grupo não foi encontrado.', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Grupo conhecido' })).toBeVisible();
  await page.getByLabel('Link ou identificador do grupo').fill('inválido');
  await page.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page.getByText('Informe um UUID válido', { exact: false })).toBeVisible();
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error('indisponível');
    };
  });
  await page.goto('/meus-grupos');
  await expect(
    page.getByText('O histórico salvo não está disponível.', { exact: false }),
  ).toBeVisible();
});
