import { test, expect } from '@playwright/test';
import { mockApi, groupId, fillAccount, fillCreation, overflow } from './auth-fixtures';
test('cadastro Unicode, confirmação, mostrar/ocultar, autenticação automática e destino seguro', async ({
  page,
}) => {
  const api = await mockApi(page, false);
  await page.goto('/cadastro?returnTo=%2Fcriar-grupo');
  await expect(page.getByRole('button', { name: 'Criar minha conta' })).toBeDisabled();
  await fillAccount(page, true);
  await page.getByLabel(/^Confirmação de senha(?: \*)?$/).fill('Diferente!1');
  await expect(page.getByRole('button', { name: 'Criar minha conta' })).toBeDisabled();
  await page.getByLabel(/^Senha(?: \*)?$/).fill('Áé1!abcd');
  await page.getByLabel(/^Confirmação de senha(?: \*)?$/).fill('Áé1!abcd');
  await page.getByRole('button', { name: 'Mostrar senha', exact: true }).click();
  await expect(page.getByLabel(/^Senha(?: \*)?$/)).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ocultar senha', exact: true }).click();
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await expect(page.getByLabel('Nome do grupo')).toBeVisible();
  expect(api.bootstraps).toBe(2);
  expect(api.requests.filter((r) => r.path === '/auth/register')).toHaveLength(1);
  await expect(page.getByLabel(/^Senha(?: \*)?$/)).toHaveCount(0);
});
test('login inválido, 429 Retry-After e open redirect bloqueado', async ({ page }) => {
  const api = await mockApi(page, false);
  await page.goto('/entrar?returnTo=https://evil.example');
  await fillAccount(page, false);
  api.nextCode = 'INVALID_CREDENTIALS';
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('E-mail ou senha inválidos');
  await page.getByLabel(/^Senha(?: \*)?$/).fill('Aa1!abcd');
  api.nextCode = 'RATE_LIMITED';
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'segundos' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Entrar', exact: true })).toBeEnabled({
    timeout: 5000,
  });
  await page.getByLabel(/^Senha(?: \*)?$/).fill('Aa1!abcd');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(/meus-grupos$/);
  await expect(page.getByRole('heading', { name: 'Grupos que organizo' })).toBeVisible();
});
test('convite público retorna após cadastro, sem inscrição automática e com confirmação explícita', async ({
  page,
}) => {
  const api = await mockApi(page, false);
  api.owner = false;
  await page.goto('/grupos/' + groupId);
  await page.getByRole('link', { name: 'Criar conta', exact: true }).last().click();
  await fillAccount(page, true);
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await expect(page.getByRole('button', { name: 'Confirmar minha participação' })).toBeVisible();
  expect(
    api.requests.filter((r) => r.method === 'POST' && r.path.endsWith('/participants')),
  ).toHaveLength(0);
  await expect(page.getByLabel('Nome do participante')).toHaveCount(0);
  await page.getByLabel('Sugestões de presentes').fill('Café');
  await page.getByRole('button', { name: 'Confirmar minha participação' }).click();
  await expect(page.getByRole('heading', { name: 'Participação confirmada!' })).toBeVisible();
  await expect(page.locator('img[alt*="presente dourado"]')).toBeVisible();
  expect(
    api.requests.find((r) => r.method === 'POST' && r.path.endsWith('/participants'))?.body,
  ).toEqual({ giftSuggestions: 'Café' });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Você já faz parte da turma' })).toBeVisible();
});
test('grupo com e sem opt-in, faixa e endereço e confirmação sem credenciais', async ({ page }) => {
  const api = await mockApi(page);
  for (const participate of [false, true]) {
    await fillCreation(page, participate);
    await expect(page.getByLabel('Também quero participar')).toBeChecked({ checked: participate });
    await page.getByLabel('Valor mínimo').fill('50,00');
    await page.getByLabel('Valor máximo').fill('50,00');
    await page.getByLabel('Endereço completo').fill('Rua São João, 10 & bloco #B');
    await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Seu grupo está pronto!' })).toBeVisible();
    await expect(page.locator('img[alt*="presente dourado"]')).toBeVisible();
    const request = api.requests.filter((r) => r.path === '/groups' && r.method === 'POST').at(-1)!;
    expect(request.body?.['participate']).toBe(participate);
    expect(request.body?.['minGiftAmount']).toBe(50);
    expect(request.body?.['maxGiftAmount']).toBe(50);
    for (const key of [
      'giftAmount',
      'adminPassword',
      'organizerName',
      'organizerParticipant',
      'phone',
    ])
      expect(Object.keys(request.body!)).not.toContain(key);
    const invitation = await page.getByLabel('Link público de participação').inputValue();
    expect(new URL(invitation).pathname).toBe('/grupos/' + groupId);
    expect(new URL(invitation).search + new URL(invitation).hash).toBe('');
    await expect(page.getByRole('link', { name: 'Administrar grupo', exact: true })).toBeVisible();
  }
  expect(
    api.requests.filter((r) => r.method === 'POST' && r.path.endsWith('/participants')),
  ).toHaveLength(0);
});
test('meus grupos, listas vazias, duas categorias e armazenamento legado removido isoladamente', async ({
  page,
}) => {
  const api = await mockApi(page);
  api.empty = true;
  await page.addInitScript(() => {
    localStorage.setItem('operacao-noel.admin-groups.v1', '[]');
    localStorage.setItem('unrelated-preference', 'keep');
  });
  await page.goto('/meus-grupos');
  await expect(
    page.getByText('Você ainda não organiza nenhum grupo.', { exact: false }),
  ).toBeVisible();
  api.empty = false;
  api.member = true;
  await page.reload();
  await expect(page.locator('.history-list li')).toHaveCount(2);
  const storage = await page.evaluate(() => ({
    local: { ...localStorage },
    session: { ...sessionStorage },
  }));
  expect(storage).toEqual({ local: { 'unrelated-preference': 'keep' }, session: {} });
  expect(api.requests.some((r) => r.path === '/me/groups')).toBe(true);
});
test('CSRF inválido renova bootstrap sem repetir criação; 403 não faz logout', async ({ page }) => {
  const api = await mockApi(page);
  await fillCreation(page);
  api.nextCode = 'CSRF_INVALID';
  await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('proteção da sessão');
  expect(api.requests.filter((r) => r.path === '/groups' && r.method === 'POST')).toHaveLength(1);
  expect(api.bootstraps).toBe(2);
  api.owner = false;
  await page.goto('/grupos/' + groupId + '/admin');
  await expect(page.getByRole('alert')).toContainText('permissão');
  await expect(page.getByRole('button', { name: 'Sair', exact: true })).toBeVisible();
});
test('resultado por grupo: espera, não participante, revelação, Maps e limpeza ao sair', async ({
  page,
}) => {
  const api = await mockApi(page);
  await page.goto('/grupos/' + groupId + '/resultado');
  await expect(page.getByRole('alert')).toContainText('não participa');
  api.member = true;
  await page.reload();
  await expect(page.getByRole('heading', { name: 'A surpresa está a caminho.' })).toBeVisible();
  api.group.status = 'DRAWN';
  await page.getByRole('button', { name: 'Atualizar situação' }).click();
  await expect(page.getByText('João Pedro!', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Revelar meu amigo secreto' }).click();
  await expect(page.getByText('João Pedro!', { exact: true })).toBeVisible();
  const maps = page.getByRole('link', { name: 'Ver no Google Maps' });
  expect(new URL((await maps.getAttribute('href')) ?? '').searchParams.get('query')).toBe(
    api.group.address,
  );
  await page.getByRole('button', { name: 'Fechar meu segredo' }).click();
  await expect(page.getByText('João Pedro!', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('João Pedro!', { exact: true })).toHaveCount(0);
  expect(api.requests.filter((r) => r.authorization)).toHaveLength(0);
});
test('restauração aguarda rede, falha temporária não vira logout e sessão expirada oculta dados', async ({
  page,
}) => {
  const api = await mockApi(page);
  api.offline = true;
  await page.goto('/meus-grupos');
  await expect(page.getByRole('heading', { name: 'Vamos tentar de novo?' })).toBeVisible();
  await expect(page.locator('.history-list')).toHaveCount(0);
  api.offline = false;
  await page.getByRole('button', { name: 'Tentar novamente', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Grupos que organizo' })).toBeVisible();
  api.nextCode = 'UNAUTHORIZED';
  await page.goto('/grupos/' + groupId + '/admin');
  await expect(page.getByRole('heading', { name: 'Entre novamente para continuar' })).toBeVisible();
  await expect(page.locator('.participant-list')).toHaveCount(0);
  await overflow(page);
});

test('teclado, foco do diálogo e formulário rolável em celular pequeno', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockApi(page);
  await page.goto('/grupos/' + groupId + '/admin');
  const edit = page.getByRole('button', { name: 'Editar', exact: true });
  await edit.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  const save = dialog.getByRole('button', { name: 'Salvar alterações', exact: true });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  await save.focus();
  await page.keyboard.press('Tab');
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(edit).toBeFocused();
  await overflow(page);
});
