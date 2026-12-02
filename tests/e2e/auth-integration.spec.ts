import { test, expect, Page } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
async function register(page: Page, name: string) {
  await page.goto('/cadastro');
  await page.getByLabel(/^Nome(?: \*)?$/).fill(name);
  await page.getByLabel(/^E-mail(?: \*)?$/).fill(randomUUID() + '@example.test');
  await page.getByLabel(/^Senha(?: \*)?$/).fill('Ficticio!2026');
  await page.getByLabel(/^Confirmação de senha(?: \*)?$/).fill('Ficticio!2026');
  const response = page.waitForResponse((r) => r.url().endsWith('/api/v1/auth/register'));
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  expect((await response).status()).toBe(201);
  await expect(page.getByRole('heading', { name: 'Meus grupos', exact: true })).toBeVisible();
}
async function join(page: Page, id: string) {
  await page.goto('/grupos/' + id);
  await page.getByLabel('Sugestões de presentes').fill('Livros e chocolate');
  await page.getByRole('button', { name: 'Confirmar minha participação' }).click();
  await expect(page.getByRole('heading', { name: 'Participação confirmada!' })).toBeVisible();
}
test('integração real: conta, grupo, QR, participação, propriedade, restrições, sorteio e resultado isolado', async ({
  page,
  browser,
}) => {
  const contexts = [];
  const diagnostics: unknown[] = [];
  page.on('request', async (req) => {
    if (!req.url().includes('/api/v1/')) return;
    const headers = await req.allHeaders();
    const raw = headers['cookie']?.match(/(?:^|; )noel-csrf=([^;]+)/)?.[1];
    const masked = headers['x-csrf-token'];
    let matches: boolean | null = null;
    if (masked && raw) {
      const bytes = Buffer.from(masked, 'base64url'),
        half = bytes.length / 2;
      const decoded = Buffer.from(
        bytes.subarray(half).map((value, index) => value ^ bytes[index]),
      ).toString();
      matches = decoded === raw;
    }
    diagnostics.push({
      kind: 'request',
      path: new URL(req.url()).pathname,
      method: req.method(),
      hasCsrfCookie: !!raw,
      hasCsrfHeader: !!masked,
      headerMatchesCookie: matches,
    });
  });
  page.on('response', async (res) => {
    if (!res.url().includes('/api/v1/')) return;
    const headers = await res.allHeaders();
    diagnostics.push({
      kind: 'response',
      path: new URL(res.url()).pathname,
      status: res.status(),
      setsCookie: !!headers['set-cookie'],
    });
  });
  try {
    await register(page, 'Ana Integração');
    await page.goto('/criar-grupo');
    await page.getByLabel('Nome do grupo').fill('TESTE FRONTEND AUTH ' + randomUUID().slice(0, 8));
    await page.getByLabel('Data do encontro').fill('2100-12-25');
    await page.getByLabel('Endereço completo').fill('Rua Fictícia, 10 & bloco #B');
    await page.getByLabel('Valor mínimo').fill('50,00');
    await page.getByLabel('Valor máximo').fill('100,00');
    await page.getByLabel('Também quero participar').check();
    await page.getByLabel('Sugestões de presentes').fill('Café');
    await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Seu grupo está pronto!' })).toBeVisible();
    const invitation = await page.getByLabel('Link público de participação').inputValue(),
      id = new URL(invitation).pathname.split('/').at(-1)!;
    const qr = page.getByAltText('QR Code do convite público de participação');
    await expect(qr).toHaveAttribute('src', /^data:image/);
    const png = PNG.sync.read(await qr.screenshot());
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(invitation);
    const people: Page[] = [];
    for (const name of ['Bruna Integração', 'Carlos Integração']) {
      const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4300' });
      contexts.push(context);
      const p = await context.newPage();
      await register(p, name);
      await join(p, id);
      people.push(p);
    }
    await people[0].goto('/grupos/' + id + '/admin');
    await expect(people[0].getByRole('alert')).toContainText('permissão');
    await expect(people[0].locator('.participant-list')).toHaveCount(0);
    await page.goto('/meus-grupos');
    await expect(page.locator('.history-list li')).toHaveCount(2);
    await page.reload();
    await expect(page.locator('.history-list li')).toHaveCount(2);
    await page.goto('/grupos/' + id + '/admin');
    await expect(page.locator('.participant-list li')).toHaveCount(3);
    const source = page.getByLabel('Esta pessoa', { exact: true }),
      target = page.getByLabel('Esta outra pessoa', { exact: true });
    const ids = await source
      .locator('option')
      .evaluateAll((options) =>
        options.map((o) => (o as HTMLOptionElement).value).filter((v) => !v.endsWith(': 0')),
      );
    expect(ids).toHaveLength(3);
    for (const value of ids.slice(1)) {
      await source.selectOption(ids[0]);
      await target.selectOption(value);
      await page
        .locator('.restriction-form')
        .getByRole('button', { name: 'Adicionar', exact: true })
        .click();
      await expect(
        page.getByRole('status').filter({ hasText: 'Restrição adicionada' }),
      ).toBeVisible();
    }
    await page.getByRole('button', { name: 'Realizar sorteio', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar sorteio definitivo' }).click();
    await expect(page.getByRole('alert')).toContainText('Revise as restrições');
    await expect(page.getByText('Inscrições abertas', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Agora não', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page
      .getByRole('button', { name: /Remover restrição/ })
      .first()
      .click();
    await page.getByRole('button', { name: 'Confirmar remoção' }).click();
    await expect(page.locator('.restriction-list li')).toHaveCount(1);
    await page.getByRole('button', { name: 'Realizar sorteio', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar sorteio definitivo' }).click();
    await expect(page.getByText('Sorteio realizado', { exact: true })).toBeVisible();
    await expect(page.locator('.participant-list').getByRole('button')).toHaveCount(0);
    await page.goto('/grupos/' + id + '/resultado');
    await page.getByRole('button', { name: 'Revelar meu amigo secreto' }).click();
    const own = await page.locator('.recipient-reveal h2').textContent();
    await people[0].goto('/grupos/' + id + '/resultado');
    await people[0].getByRole('button', { name: 'Revelar meu amigo secreto' }).click();
    expect(await people[0].locator('.recipient-reveal h2').textContent()).not.toBe(own);
    const ownRecipient = await people[0].locator('.recipient-reveal h2 strong').textContent();
    const attempted = await people[0].evaluate(
      async ({ group, source }) => {
        const response = await fetch(
          '/api/v1/groups/' + group + '/result?participantId=' + source,
          { credentials: 'include' },
        );
        const body = await response.json();
        return { status: response.status, name: body.recipient?.name };
      },
      { group: id, source: ids[0].split(': ').at(-1)! },
    );
    expect(attempted.status).toBe(200);
    expect(ownRecipient).toContain(attempted.name);
    await page.goto('/grupos/' + id + '/admin');
    await page.getByRole('button', { name: 'Editar', exact: true }).click();
    await page.getByLabel('Endereço completo').fill('Novo endereço fictício');
    await page.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText('Novo endereço fictício', { exact: true })).toBeVisible();
    await page.goto('/grupos/' + id + '/resultado');
    await page.getByRole('button', { name: 'Revelar meu amigo secreto' }).click();
    expect(await page.locator('.recipient-reveal h2').textContent()).toBe(own);
    await expect(page.getByText('Novo endereço fictício', { exact: true })).toBeVisible();
    const storage = await page.evaluate(() => ({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }));
    expect(storage).toEqual({ local: {}, session: {} });
    await page.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/meus-grupos');
    await expect(page).toHaveURL(/entrar/);
  } finally {
    mkdirSync('auth-review/validation', { recursive: true });
    writeFileSync(
      'auth-review/validation/csrf-diagnostic.json',
      JSON.stringify(diagnostics, null, 2),
    );
    for (const context of contexts) await context.close();
  }
});
