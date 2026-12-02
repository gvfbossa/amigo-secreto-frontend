import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, fillCreation, login, groupId, individualToken } from './mel-fixtures';
const views = [
  [320, 568],
  [360, 640],
  [390, 844],
  [412, 915],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [390, 700],
  [360, 560],
] as const;
const directory = 'mel-review/screenshots';
mkdirSync(directory, { recursive: true });
const states = [
  'history-empty',
  'create-basic',
  'create-organizer',
  'created-organizer',
  'join',
  'joined',
  'whatsapp-prompt',
  'history-populated',
  'admin',
  'edit-modal',
  'draw-modal',
  'result-entry',
  'result-ready',
  'result-revealed',
];
for (const [width, height] of views) {
  test('MEL responsividade e acessibilidade ' + width + 'x' + height, async ({ browser }) => {
    const rows: unknown[] = [];
    for (const state of states) {
      const context = await browser.newContext({
        baseURL: 'http://127.0.0.1:4200',
        viewport: { width, height },
        locale: 'pt-BR',
        timezoneId: 'America/Sao_Paulo',
        reducedMotion: 'reduce',
      });
      const page = await context.newPage(),
        errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.name));
      await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
      const api = await mockApi(page);
      try {
        if (state === 'history-empty') await page.goto('/meus-grupos');
        if (state === 'create-basic') await page.goto('/criar-grupo');
        if (state === 'create-organizer' || state === 'created-organizer') {
          await fillCreation(page, true);
          await page.getByLabel('WhatsApp', { exact: false }).fill('(11) 99999-9999');
          if (state === 'created-organizer') {
            await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
            await page.getByRole('heading', { name: 'Seu grupo está pronto!' }).waitFor();
          }
        }
        if (['join', 'joined', 'whatsapp-prompt'].includes(state)) {
          await page.goto('/grupos/' + groupId);
          await page.getByLabel('Nome do participante').waitFor();
          if (state !== 'join') {
            await page.getByLabel('Nome do participante').fill('Participante de teste');
            await page.getByRole('button', { name: 'Aceitar minha missão' }).click();
            await page.getByRole('heading', { name: 'Participação confirmada!' }).waitFor();
          }
          if (state === 'whatsapp-prompt')
            await page.getByRole('button', { name: 'Salvar no meu WhatsApp', exact: true }).click();
        }
        if (['history-populated', 'admin', 'edit-modal', 'draw-modal'].includes(state)) {
          await login(page);
          if (state === 'history-populated') {
            if (width < 1024) {
              await page.getByRole('button', { name: 'Abrir navegação' }).click();
              await page
                .getByRole('navigation', { name: 'Navegação móvel' })
                .getByRole('link', { name: 'Administrar meus grupos' })
                .click();
            } else
              await page
                .getByRole('navigation', { name: 'Navegação principal' })
                .getByRole('link', { name: 'Administrar meus grupos' })
                .click();
          }
          if (state === 'edit-modal')
            await page.getByRole('button', { name: 'Editar', exact: true }).click();
          if (state === 'draw-modal')
            await page.getByRole('button', { name: 'Realizar sorteio', exact: true }).click();
        }
        if (state === 'result-entry') await page.goto('/meu-segredo');
        if (state === 'result-ready' || state === 'result-revealed') {
          api.group.status = 'DRAWN';
          await page.goto('/meu-segredo#' + individualToken);
          await page.locator('.secret-stage').waitFor();
          if (state === 'result-revealed') {
            await page
              .getByRole('button', { name: 'Revelar meu amigo secreto', exact: true })
              .click();
            await page.locator('.recipient-reveal').waitFor();
          }
        }
        await page.locator('main h1').first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        );
        expect(overflow).toBe(false);
        expect(errors).toEqual([]);
        if (state.endsWith('modal'))
          expect(await page.locator('dialog').evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(
            true,
          );
        await page.evaluate(() => {
          window.scrollTo(0, 0);
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        });
        await page.screenshot({
          path: directory + '/' + state + '-' + width + 'x' + height + '.png',
          fullPage: !state.endsWith('modal'),
          animations: 'disabled',
        });
        let violations: unknown[] = [];
        if ([320, 390, 768, 1440].includes(width) && height !== 700) {
          const audit = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze();
          violations = audit.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            targets: v.nodes.map((n) => n.target),
          }));
          expect(violations).toEqual([]);
        }
        rows.push({
          state,
          viewport: [width, height],
          overflow,
          errors,
          violations,
          audited: [320, 390, 768, 1440].includes(width) && height !== 700,
        });
      } finally {
        await context.close();
      }
    }
    writeFileSync(
      'mel-review/responsive-' + width + 'x' + height + '.json',
      JSON.stringify(rows, null, 2),
    );
  });
}
test('MEL todas as apresentações monetárias e bloqueio de faixa inválida', async ({ page }) => {
  const state = await mockApi(page);
  for (const [min, max, text] of [
    [null, null, 'Valor não definido'],
    [50, null, 'A partir de R$'],
    [null, 100, 'Até R$'],
    [50, 100, 'De R$'],
    [50, 50, 'R$'],
  ] as const) {
    state.group.minGiftAmount = min;
    state.group.maxGiftAmount = max;
    await page.goto('/grupos/' + groupId);
    await expect(page.locator('.event-details')).toContainText(text);
  }
  await fillCreation(page);
  await page.getByLabel('Valor mínimo do presente').fill('100');
  await page.getByLabel('Valor máximo do presente').fill('50');
  await page.getByLabel('Valor máximo do presente').blur();
  await expect(page.getByText('O valor máximo não pode ser inferior ao mínimo.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Criar meu grupo', exact: true })).toBeDisabled();
  await page.getByLabel('Valor máximo do presente').fill('100');
  await expect(page.getByRole('button', { name: 'Criar meu grupo', exact: true })).toBeEnabled();
  await page.getByLabel('Valor mínimo do presente').fill('1,234');
  await expect(page.getByRole('button', { name: 'Criar meu grupo', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Valor mínimo do presente')).toHaveValue('1,234');
});
