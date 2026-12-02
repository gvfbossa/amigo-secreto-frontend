import { test, expect } from '@playwright/test';
import { CreatedGroup, IndividualResult } from '../../src/app/core/models/api.models';

test('MEL integração real: organizador inscrito atomicamente, Bearer e edição após sorteio', async ({
  page,
  request,
}) => {
  const name = 'TESTE FRONTEND MEL ' + Date.now();
  const password = 'Noel!Integração123';
  const bodies: Record<string, unknown>[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname === '/api/v1/groups' && req.method() === 'POST')
      bodies.push(req.postDataJSON());
  });
  await page.goto('/criar-grupo');
  await page.getByLabel('Nome do grupo').fill(name);
  await page.getByLabel('Seu nome como organizador').fill('Organizadora fictícia');
  await page.getByLabel('Data do encontro').fill('2100-12-25');
  await page.getByLabel('Valor mínimo do presente').fill('50,00');
  await page.getByLabel('Endereço completo').fill('Rua fictícia, 10 & bloco B');
  await page.getByLabel('Senha administrativa').fill(password);
  await page.getByLabel('Também quero participar do amigo secreto').check();
  await page.getByLabel('Nome do participante').fill('Organizadora participante');
  await page.getByLabel('WhatsApp', { exact: false }).fill('+55 11 99999-9999');
  const createdResponse = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/v1/groups' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
  const response = await createdResponse;
  expect(response.status()).toBe(201);
  const created = (await response.json()) as CreatedGroup;
  await expect(page.locator('.organizer-individual')).toBeVisible();
  expect(created.group.participantCount).toBe(1);
  expect(created.group.minGiftAmount).toBe(50);
  expect(created.group.maxGiftAmount).toBeNull();
  expect(created.organizerParticipant?.participant.name).toBe('Organizadora participante');
  expect(bodies).toHaveLength(1);
  expect(Object.keys(bodies[0]).sort()).toEqual([
    'address',
    'adminPassword',
    'description',
    'eventDate',
    'location',
    'maxGiftAmount',
    'minGiftAmount',
    'name',
    'organizerName',
    'organizerParticipant',
  ]);
  expect(bodies[0]['organizerParticipant']).toEqual({
    name: 'Organizadora participante',
    giftSuggestions: null,
  });
  await page.getByRole('button', { name: 'Acessar meu amigo secreto', exact: true }).click();
  await expect(page.locator('.secret-stage')).toBeVisible();
  await expect(page.locator('.event-details')).toContainText('A partir de');
  await expect(page.getByRole('link', { name: 'Ver no Google Maps' })).toBeVisible();
  const id = created.group.id;
  await page.goto('/grupos/' + id + '/admin');
  await expect(page.getByRole('heading', { name: 'Olá, organizador.' })).toBeVisible();
  await page.getByLabel('Senha administrativa').fill(password);
  await page.getByRole('button', { name: 'Entrar no meu grupo', exact: true }).click();
  await page.locator('.dashboard-grid').waitFor();
  const participants = await request.post('/api/v1/groups/' + id + '/participants', {
    data: { name: 'Pessoa fictícia B' },
  });
  expect(participants.status()).toBe(201);
  expect(
    (
      await request.post('/api/v1/groups/' + id + '/participants', {
        data: { name: 'Pessoa fictícia C' },
      })
    ).status(),
  ).toBe(201);
  await page.reload(); // Sessões são efêmeras: login novamente após recarregar.
  await page.getByLabel('Senha administrativa').fill(password);
  await page.getByRole('button', { name: 'Entrar no meu grupo', exact: true }).click();
  await page.getByRole('button', { name: 'Realizar sorteio', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar sorteio definitivo' }).click();
  await expect(page.getByText('Sorteio realizado! Avise a turma:', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Editar', exact: true }).click();
  await page.getByLabel('Endereço completo').fill('Novo endereço fictício após sorteio');
  await page.getByLabel('Valor máximo do presente').fill('75,00');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(
    page.getByText('Informações do encontro atualizadas.', { exact: true }),
  ).toBeVisible();
  const token = created.organizerParticipant!.token;
  await page.goto('/meu-segredo#' + token);
  await expect(page.locator('.secret-stage')).toBeVisible();
  await expect(page).toHaveURL(/\/meu-segredo$/);
  await expect(page.locator('.event-details')).toContainText('Novo endereço fictício após sorteio');
  await expect(page.locator('.event-details')).toContainText('De R$');
  await page.getByRole('button', { name: 'Revelar meu amigo secreto', exact: true }).click();
  await expect(page.locator('.recipient-reveal')).toBeVisible();
  const result = await request.get('/api/v1/me/result', {
    headers: { Authorization: 'Bearer ' + token },
  });
  expect(result.status()).toBe(200);
  const individual = (await result.json()) as IndividualResult;
  expect(individual.event.id).toBe(id);
  expect(individual.recipient?.name).not.toBe('Organizadora participante');
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('operacao-noel.admin-groups.v1') ?? '[]'),
  );
  expect(stored).toEqual([{ id, name }]);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});
