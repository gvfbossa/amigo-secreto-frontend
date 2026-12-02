import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import {
  ParticipantAccess,
  Session,
  IndividualResult,
  Participant,
} from '../../src/app/core/models/api.models';
mkdirSync('tests/artifacts', { recursive: true });

async function noOverflow(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}
async function accessible(page: Page): Promise<void> {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(
    result.violations.map((v) => ({
      id: v.id,
      description: v.description,
      nodes: v.nodes.map((n) => n.target),
    })),
  ).toEqual([]);
}

test('páginas públicas, teclado, acessibilidade e responsividade', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.name));
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Uma tradição');
    await page.evaluate(() => document.fonts.ready);
    await noOverflow(page);
    await page.screenshot({ path: `tests/artifacts/home-${width}.png`, fullPage: true });
  }
  await accessible(page);
  await page.goto('/criar-grupo');
  await page.setViewportSize({ width: 320, height: 900 });
  await noOverflow(page);
  await accessible(page);
  await page.screenshot({ path: 'tests/artifacts/create-320.png', fullPage: true });
  await expect(page.getByRole('button', { name: 'Criar meu grupo', exact: true })).toBeDisabled();
  await page.getByLabel('Nome do grupo').fill('  ');
  await page.getByLabel('Nome do grupo').blur();
  await expect(page.getByText('Preencha este campo.').first()).toBeVisible();
  await page.goto('/meu-segredo');
  await noOverflow(page);
  await accessible(page);
  await page.goto('/organizador');
  await noOverflow(page);
  await accessible(page);
  await page.goto('/pagina-inexistente');
  await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible();
  await noOverflow(page);
  await page.goto('/grupos/00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: 'Não encontramos sua missão' })).toBeVisible();
  await page.goto('/grupos/00000000-0000-4000-8000-000000000000/admin');
  await expect(page.getByRole('heading', { name: 'Olá, organizador.' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Uma tradição');
  await page.getByRole('link', { name: 'Operação Noel — início' }).focus();
  await page.keyboard.press('Shift+Tab');
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  expect(errors).toEqual([]);
});

test('fluxo completo real, restrições, reemissão, sorteio e segredo individual', async ({
  page,
  browser,
  request,
}) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (e) => runtimeErrors.push(e.name));
  const requests: {
    path: string;
    auth: string | undefined;
    method: string;
    body: boolean;
    contentType: string | undefined;
  }[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.pathname.startsWith('/api/'))
      requests.push({
        path: u.pathname,
        auth: r.headers()['authorization'],
        method: r.method(),
        body: r.postData() !== null,
        contentType: r.headers()['content-type'],
      });
  });
  const stamp = Date.now();
  const name = `TESTE FRONTEND E2E ${stamp}`;
  const password = `Noel!Teste${stamp}`;
  await page.goto('/criar-grupo');
  await page.getByLabel('Nome do grupo').fill(name);
  await page.getByLabel('Seu nome como organizador').fill('Organizador Fictício QA');
  await page
    .getByLabel('Uma mensagem para o grupo')
    .fill('Grupo fictício criado exclusivamente para validar o frontend.');
  await page.getByLabel('Data do encontro').fill('2100-12-25');
  await page.getByLabel('Valor mínimo do presente').fill('125,50');
  await page.getByLabel('Valor máximo do presente').fill('200,00');
  await page.getByLabel('Endereço completo').fill('Rua do teste, 10 — bloco B');
  await page.getByLabel('Local do encontro').fill('Local de teste');
  await page.getByLabel('Senha administrativa').fill(password);
  await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Seu grupo está pronto!' })).toBeVisible();
  const invite = await page.getByLabel('Link público de participação').inputValue();
  const id = new URL(invite).pathname.split('/').at(-1)!;
  expect(new URL(invite).origin).toBe('http://127.0.0.1:4200');
  expect(new URL(invite).hash).toBe('');
  expect(invite.includes('/api/')).toBe(false);
  await expect(page.getByAltText('QR Code do convite público de participação')).toBeVisible();
  const dataUri = await page
    .getByAltText('QR Code do convite público de participação')
    .getAttribute('src');
  const png = PNG.sync.read(Buffer.from(dataUri!.split(',')[1], 'base64'));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  expect(decoded?.data).toBe(invite);
  await page.getByRole('button', { name: 'Copiar convite', exact: true }).click();
  await expect(page.getByText('Convite copiado!', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'tests/artifacts/created-desktop.png', fullPage: true });

  const participantContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });
  const visitor = await participantContext.newPage();
  const people: ParticipantAccess[] = [];
  for (const person of ['Participante Fictício A', 'Participante Fictício B']) {
    await visitor.goto(invite);
    await expect(visitor.getByRole('heading', { name, exact: true })).toBeVisible();
    await noOverflow(visitor);
    await visitor.getByLabel('Nome do participante').fill(person);
    await visitor
      .getByLabel('Sugestões de presentes')
      .fill('Livros e chocolate — sugestão fictícia.');
    const response = visitor.waitForResponse(
      (r) => r.url().endsWith(`/groups/${id}/participants`) && r.request().method() === 'POST',
    );
    await visitor.getByRole('button', { name: 'Aceitar minha missão' }).click();
    people.push((await (await response).json()) as ParticipantAccess);
    await expect(visitor.getByRole('heading', { name: 'Participação confirmada!' })).toBeVisible();
    await expect(
      visitor.getByText('Seu acesso é pessoal e secreto.', { exact: false }),
    ).toBeVisible();
    await noOverflow(visitor);
    const privateAddress = await visitor.getByLabel('Endereço da área individual').inputValue();
    expect(privateAddress).toBe('http://127.0.0.1:4200/meu-segredo');
    expect(Boolean(new URL(privateAddress).hash)).toBe(false);
  }
  await visitor.getByRole('button', { name: 'Acessar meu amigo secreto', exact: true }).click();
  await expect(
    visitor.getByText('O sorteio ainda não foi realizado.', { exact: false }),
  ).toBeVisible();
  await noOverflow(visitor);
  await accessible(visitor);

  await page.getByRole('link', { name: 'Acessar área administrativa' }).click();
  await page.getByLabel('Senha administrativa').fill('SenhaIncorreta!123');
  await page.getByRole('button', { name: 'Entrar no meu grupo' }).click();
  await expect(
    page.getByText('Senha ou identificador incorretos.', { exact: false }),
  ).toBeVisible();
  await page.getByLabel('Senha administrativa').fill(password);
  const sessionResponse = page.waitForResponse(
    (r) => r.url().endsWith(`/groups/${id}/admin/sessions`) && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Entrar no meu grupo' }).click();
  const session = (await (await sessionResponse).json()) as Session;
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Realizar sorteio', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Adicionar', exact: true }).first().click();
  await page.getByLabel('Nome do participante').fill('Participante Fictício C');
  const thirdResponse = page.waitForResponse(
    (r) => r.url().endsWith(`/groups/${id}/admin/participants`) && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Adicionar participante', exact: true }).click();
  people.push((await (await thirdResponse).json()) as ParticipantAccess);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Já guardei o acesso · Fechar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByLabel('Local do encontro').fill('Local de teste atualizado');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(
    page.getByText('Informações do encontro atualizadas.', { exact: true }),
  ).toBeVisible();
  // Reissue before draw; verify revocation and keep only the replacement key.
  await page
    .getByRole('button', {
      name: `Reemitir acesso de ${people[0].participant.name} #${people[0].participant.id}`,
      exact: true,
    })
    .click();
  const rotateResponse = page.waitForResponse((r) =>
    r.url().endsWith(`/participants/${people[0].participant.id}/token`),
  );
  await page.getByRole('button', { name: 'Reemitir chave', exact: true }).click();
  const replacement = (await (await rotateResponse).json()) as { token: string };
  const oldAccess = await request.get('/api/v1/me/result', {
    headers: { Authorization: `Bearer ${people[0].token}` },
  });
  expect(oldAccess.status()).toBe(401);
  people[0].token = replacement.token;
  await page.getByRole('button', { name: 'Já guardei o acesso · Fechar' }).click();
  // Add and remove an explicitly disposable person.
  await page.getByRole('button', { name: 'Adicionar', exact: true }).first().click();
  await page.getByLabel('Nome do participante').fill('Participante Temporário QA');
  const tempResponse = page.waitForResponse(
    (r) => r.url().endsWith(`/admin/participants`) && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Adicionar participante', exact: true }).click();
  const temp = (await (await tempResponse).json()) as ParticipantAccess;
  await page.getByRole('button', { name: 'Já guardei o acesso · Fechar' }).click();
  await page
    .getByRole('button', {
      name: `Remover ${temp.participant.name} #${temp.participant.id}`,
      exact: true,
    })
    .click();
  await page.getByRole('button', { name: 'Confirmar remoção', exact: true }).click();
  await expect(page.getByText('Participante removido.', { exact: false })).toBeVisible();
  async function restrict(source: Participant, target: Participant): Promise<void> {
    await page
      .getByLabel('Esta pessoa', { exact: true })
      .selectOption({ label: `${source.name} · #${source.id}` });
    await page
      .getByLabel('Esta outra pessoa', { exact: true })
      .selectOption({ label: `${target.name} · #${target.id}` });
    await page
      .locator('.restriction-form')
      .getByRole('button', { name: 'Adicionar', exact: true })
      .click();
    await expect(
      page.getByText('Restrição adicionada. A direção inversa continua permitida.', {
        exact: true,
      }),
    ).toBeVisible();
  }
  await restrict(people[0].participant, people[1].participant);
  await restrict(people[0].participant, people[2].participant);
  await page.getByRole('button', { name: 'Realizar sorteio', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar sorteio definitivo' }).click();
  await expect(
    page.getByText('As restrições impedem uma combinação válida.', { exact: false }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Agora não' }).click();
  await expect(page.locator('.status-badge')).toHaveText('Inscrições abertas');
  await page.locator('.restriction-list li').last().getByRole('button').click();
  await page.getByRole('button', { name: 'Confirmar remoção', exact: true }).click();
  await expect(page.getByText('Restrição removida.', { exact: true })).toBeVisible();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await noOverflow(page);
  }
  await accessible(page);
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Editar', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Editar', exact: true }).blur();
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await page.screenshot({ path: 'tests/artifacts/admin-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Realizar sorteio', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar sorteio definitivo' }).click();
  await expect(page.getByText('Sorteio realizado! Avise a turma:', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Realizar sorteio', exact: true })).toHaveCount(0);
  await expect(page.locator('.participant-actions')).toHaveCount(0);
  await expect(page.locator('.recipient-reveal')).toHaveCount(0);
  await visitor.getByRole('button', { name: 'Atualizar situação' }).click();
  await expect(
    visitor.getByRole('button', { name: 'Revelar meu amigo secreto', exact: true }),
  ).toBeVisible();
  await expect(visitor.locator('.recipient-reveal')).toHaveCount(0);
  await noOverflow(visitor);
  await visitor.getByRole('button', { name: 'Revelar meu amigo secreto', exact: true }).blur();
  await visitor.screenshot({ path: 'tests/artifacts/secret-closed-mobile.png', fullPage: true });
  await visitor.emulateMedia({ reducedMotion: 'reduce' });
  await visitor.getByRole('button', { name: 'Revelar meu amigo secreto', exact: true }).click();
  await expect(visitor.locator('.gift-open')).toBeVisible();
  await expect(visitor.locator('.recipient-reveal')).toBeVisible();
  await noOverflow(visitor);
  await accessible(visitor);
  for (const width of [320, 390, 768, 1440]) {
    await visitor.setViewportSize({ width, height: 900 });
    await noOverflow(visitor);
  }
  await visitor.setViewportSize({ width: 390, height: 844 });
  await visitor.getByRole('button', { name: 'Fechar meu segredo', exact: true }).blur();
  await visitor.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
  await visitor.screenshot({ path: 'tests/artifacts/secret-open-mobile.png', fullPage: true });
  await visitor.getByRole('button', { name: 'Fechar meu segredo', exact: true }).click();
  await expect(visitor.locator('.recipient-reveal')).toHaveCount(0);
  await visitor.reload();
  await expect(visitor.getByLabel('Chave privada do participante')).toBeVisible();
  await expect(visitor.locator('.recipient-reveal')).toHaveCount(0);
  // Verify every result individually without exposing the map to the application or artifacts.
  const results: IndividualResult[] = [];
  for (const p of people) {
    const response = await request.get('/api/v1/me/result', {
      headers: { Authorization: `Bearer ${p.token}` },
    });
    expect(response.status()).toBe(200);
    results.push((await response.json()) as IndividualResult);
  }
  expect(
    results.every(
      (r, i) => r.status === 'DRAWN' && r.recipient?.name !== people[i].participant.name,
    ),
  ).toBe(true);
  expect(new Set(results.map((r) => r.recipient?.name)).size).toBe(3);
  expect(results[0].recipient?.name !== people[1].participant.name).toBe(true);
  // Editing remains supported after draw, but participant signup is closed.
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByLabel('Local do encontro').fill('Encontro final de teste');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(
    page.getByText('Informações do encontro atualizadas.', { exact: true }),
  ).toBeVisible();
  await visitor.goto(invite);
  await expect(
    visitor.getByRole('heading', { name: 'Os segredos já foram sorteados' }),
  ).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Aceitar minha missão' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Sair da administração' }).click();
  await expect(page.getByRole('heading', { name: 'Olá, organizador.' })).toBeVisible();
  const revoked = await request.get(`/api/v1/groups/${id}/admin`, {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  expect(revoked.status()).toBe(401);
  expect(
    requests
      .filter((r) => r.path.includes('/admin') && !r.path.endsWith('/admin/sessions'))
      .every((r) => r.auth === `Bearer ${session.accessToken}`),
  ).toBe(true);
  expect(requests.filter((r) => !r.path.includes('/admin')).every((r) => !r.auth)).toBe(true);
  expect(
    requests
      .filter((r) => r.method === 'DELETE' || r.path.endsWith('/draw') || r.path.endsWith('/token'))
      .every((r) => !r.body && !r.contentType),
  ).toBe(true);
  const history = (await page.evaluate(() =>
    JSON.parse(localStorage.getItem('operacao-noel.admin-groups.v1') ?? '[]'),
  )) as { id: string; name: string }[];
  expect(history).toEqual([{ id, name }]);
  expect(Object.keys(history[0]).sort()).toEqual(['id', 'name']);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
  expect(JSON.stringify(history)).not.toContain(password);
  expect(JSON.stringify(history)).not.toContain(session.accessToken);
  expect(runtimeErrors).toEqual([]);
  writeFileSync(
    'tests/artifacts/integration-summary.json',
    JSON.stringify(
      {
        groupId: id,
        groupName: name,
        endpointsValidated: 16,
        qrDecoded: true,
        draw: 'DRAWN',
        restrictionRespected: true,
        oldParticipantKeyRevoked: true,
        adminSessionRevoked: true,
        responsiveWidths: [320, 390, 768, 1440],
        credentialsRecorded: false,
      },
      null,
      2,
    ),
  );
  await participantContext.close();
});
