import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync } from 'node:fs';
import { mockApi, groupId, overflow } from './auth-fixtures';
const artifacts = 'tests/artifacts/participant-area';
mkdirSync(artifacts, { recursive: true });
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1440, 900],
])
  test(
    'participante: perfil, sugestões após sorteio e Noel ' + width + 'x' + height,
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.name));
      const api = await mockApi(page);
      api.member = true;
      api.group.status = 'DRAWN';
      await page.goto('/grupos/' + groupId + '/resultado');
      await expect(page.getByText('Olá, Ana!', { exact: true })).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Minhas sugestões', exact: true }),
      ).toBeEnabled();
      const mascot = page.locator('.area-mascot');
      await expect(mascot).toHaveAttribute('src', '/themes/christmas/noel-agent.svg');
      await expect(mascot).toBeVisible();
      async function evidence(name: string) {
        await page.evaluate(() => document.fonts.ready);
        await overflow(page);
        expect(errors).toEqual([]);
        const a = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        expect(a.violations).toEqual([]);
        await page.screenshot({
          path: artifacts + '/' + name + '-' + width + 'x' + height + '.png',
          fullPage: true,
        });
      }
      await evidence('participant');
      await page.getByRole('button', { name: 'Meus dados', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByLabel(/^Nome/)).toHaveValue('Ana');
      await expect(dialog.getByLabel(/^E-mail/)).toHaveValue('ana@example.test');
      await dialog.getByLabel(/^Nome/).fill(' ');
      await expect(dialog.getByRole('button', { name: 'Salvar meus dados' })).toBeDisabled();
      await dialog.getByLabel(/^Nome/).fill('Ana Nova');
      await dialog.getByLabel(/^E-mail/).fill('nova@example.test');
      await evidence('profile-modal');
      api.nextCode = 'EMAIL_UNAVAILABLE';
      await dialog.getByRole('button', { name: 'Salvar meus dados' }).click();
      await expect(dialog.getByRole('alert')).toContainText('e-mail já está em uso');
      await dialog.getByLabel(/^E-mail/).fill('outra@example.test');
      await dialog.getByRole('button', { name: 'Salvar meus dados' }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByText('Olá, Ana Nova!', { exact: true })).toBeVisible();
      await expect(page.getByRole('status')).toContainText('dados foram atualizados');
      await page.getByRole('button', { name: 'Minhas sugestões', exact: true }).click();
      await expect(dialog.getByLabel('Sugestões de presentes')).toHaveValue('Livros');
      await dialog.getByLabel('Sugestões de presentes').fill('Chocolate');
      await evidence('suggestions-modal');
      await dialog.getByRole('button', { name: 'Salvar sugestões' }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole('status')).toContainText('sugestões foram atualizadas');
      await page.getByRole('button', { name: 'Minhas sugestões', exact: true }).click();
      await expect(dialog.getByLabel('Sugestões de presentes')).toHaveValue('Chocolate');
      await dialog.getByRole('button', { name: 'Remover sugestões' }).click();
      await expect(dialog).toHaveCount(0);
      await expect(page.getByRole('status')).toContainText('sugestões foram removidas');
      await page.getByRole('button', { name: 'Minhas sugestões', exact: true }).click();
      await expect(dialog.getByLabel('Sugestões de presentes')).toHaveValue('');
      await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
      await page.getByRole('button', { name: 'Revelar meu amigo secreto' }).click();
      await expect(page.locator('.recipient-reveal')).toContainText('João Pedro');
      const writes = api.requests.filter((r) => r.method === 'PUT');
      expect(writes.every((r) => r.csrf && !r.authorization)).toBe(true);
      expect(writes.filter((r) => r.path.endsWith('/participants/me')).map((r) => r.body)).toEqual([
        { giftSuggestions: 'Chocolate' },
        { giftSuggestions: null },
      ]);
      await page.reload();
      await expect(page.getByText('Olá, Ana Nova!', { exact: true })).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Minhas sugestões', exact: true }),
      ).toBeEnabled();
      expect(
        await page.evaluate(() => localStorage.length === 0 && sessionStorage.length === 0),
      ).toBe(true);
      await overflow(page);
    },
  );
for (const width of [320, 1440])
  test('administrador: Noel preserva cabeçalho e navegação ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await mockApi(page);
    await page.goto('/grupos/' + groupId + '/admin');
    await expect(page.locator('.participant-list li')).toHaveCount(3);
    await expect(page.locator('.dashboard-title .area-mascot')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Editar', exact: true })).toBeVisible();
    await overflow(page);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: artifacts + '/admin-' + width + '.png', fullPage: true });
  });
