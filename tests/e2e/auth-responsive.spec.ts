import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, fillCreation, groupId, overflow } from './auth-fixtures';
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
const states = [
  'home',
  'login',
  'register',
  'unavailable',
  'my-groups-empty',
  'my-groups-both',
  'create-basic',
  'create-organizer',
  'created',
  'invite-anonymous',
  'invite-auth',
  'joined',
  'admin',
  'edit-modal',
  'draw-modal',
  'remove-modal',
  'forbidden',
  'not-participating',
  'result-wait',
  'result-ready',
  'result-revealed',
] as const;
mkdirSync('auth-review/screenshots', { recursive: true });
for (const [width, height] of views)
  test('conta, responsividade e acessibilidade ' + width + 'x' + height, async ({ browser }) => {
    const rows: unknown[] = [];
    for (const state of states) {
      const context = await browser.newContext({
        baseURL: 'http://127.0.0.1:4300',
        viewport: { width, height },
        reducedMotion: 'reduce',
        locale: 'pt-BR',
        timezoneId: 'America/Sao_Paulo',
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.name));
      await page.clock.setFixedTime(new Date('2026-12-02T12:00:00Z'));
      const api = await mockApi(
        page,
        !['home', 'login', 'register', 'invite-anonymous'].includes(state),
      );
      try {
        if (state === 'home') await page.goto('/');
        if (state === 'login') await page.goto('/entrar');
        if (state === 'register') await page.goto('/cadastro');
        if (state === 'unavailable') {
          api.offline = true;
          await page.goto('/meus-grupos');
          await expect(page.getByRole('heading', { name: 'Vamos tentar de novo?' })).toBeVisible();
        }
        if (state === 'my-groups-empty' || state === 'my-groups-both') {
          api.empty = state === 'my-groups-empty';
          api.member = true;
          await page.goto('/meus-grupos');
          await expect(page.getByRole('heading', { name: 'Grupos que organizo' })).toBeVisible();
        }
        if (state === 'create-basic') {
          await page.goto('/criar-grupo');
          await page.getByLabel('Nome do grupo').waitFor();
        }
        if (state === 'create-organizer' || state === 'created') {
          await fillCreation(page, true);
          if (state === 'created') {
            await page.getByRole('button', { name: 'Criar meu grupo', exact: true }).click();
            await expect(
              page.getByRole('heading', { name: 'Seu grupo está pronto!' }),
            ).toBeVisible();
          }
        }
        if (state === 'invite-anonymous' || state === 'invite-auth' || state === 'joined') {
          api.owner = false;
          await page.goto('/grupos/' + groupId);
          if (state !== 'invite-anonymous') {
            await page.getByLabel('Sugestões de presentes').waitFor();
            if (state === 'joined') {
              await page.getByRole('button', { name: 'Confirmar minha participação' }).click();
              await expect(
                page.getByRole('heading', { name: 'Participação confirmada!' }),
              ).toBeVisible();
            }
          } else
            await expect(page.getByRole('heading', { name: 'Entre na brincadeira' })).toBeVisible();
        }
        if (['admin', 'edit-modal', 'draw-modal', 'remove-modal'].includes(state)) {
          await page.goto('/grupos/' + groupId + '/admin');
          await expect(page.locator('.participant-list li')).toHaveCount(3);
          if (state === 'edit-modal')
            await page.getByRole('button', { name: 'Editar', exact: true }).click();
          if (state === 'draw-modal')
            await page.getByRole('button', { name: 'Realizar sorteio', exact: true }).click();
          if (state === 'remove-modal')
            await page.getByRole('button', { name: /Remover Ana/ }).click();
          if (state.endsWith('modal')) await expect(page.getByRole('dialog')).toBeVisible();
        }
        if (state === 'forbidden') {
          api.owner = false;
          await page.goto('/grupos/' + groupId + '/admin');
          await expect(page.getByRole('alert')).toContainText('permissão');
        }
        if (state === 'not-participating') {
          await page.goto('/grupos/' + groupId + '/resultado');
          await expect(page.getByRole('alert')).toContainText('não participa');
        }
        if (state.startsWith('result-')) {
          api.member = true;
          api.group.status = state === 'result-wait' ? 'OPEN' : 'DRAWN';
          await page.goto('/grupos/' + groupId + '/resultado');
          if (state === 'result-wait')
            await expect(
              page.getByRole('heading', { name: 'A surpresa está a caminho.' }),
            ).toBeVisible();
          else {
            await page.getByRole('button', { name: 'Revelar meu amigo secreto' }).waitFor();
            if (state === 'result-revealed')
              await page.getByRole('button', { name: 'Revelar meu amigo secreto' }).click();
          }
        }
        if (state === 'login' || state === 'register')
          await page.getByLabel(/^E-mail(?: \*)?$/).waitFor();
        await page.evaluate(() => document.fonts.ready);
        await overflow(page);
        expect(errors).toEqual([]);
        const geometry = await page.evaluate(() =>
          [...document.querySelectorAll('input,textarea,select,button,a.btn')]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return r.width > 0 && r.height > 0;
            })
            .map((el) => {
              const r = el.getBoundingClientRect();
              return {
                tag: el.tagName,
                width: r.width,
                height: r.height,
                font: parseFloat(getComputedStyle(el).fontSize),
              };
            }),
        );
        if (width < 768)
          for (const control of geometry) {
            if (control.tag === 'INPUT' || control.tag === 'TEXTAREA' || control.tag === 'SELECT')
              expect(control.font).toBeGreaterThanOrEqual(16);
          }
        let violations: unknown[] = [];
        if ([320, 390, 768, 1440].includes(width)) {
          const result = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            .analyze();
          violations = result.violations.map((v) => ({
            id: v.id,
            nodes: v.nodes.map((n) => n.target),
          }));
          expect(violations).toEqual([]);
        }
        await page.screenshot({
          path: 'auth-review/screenshots/' + state + '-' + width + 'x' + height + '.png',
          fullPage: true,
        });
        rows.push({ state, overflow: false, errors, violations, geometry });
      } finally {
        await context.close();
      }
    }
    writeFileSync(
      'auth-review/responsive-' + width + 'x' + height + '.json',
      JSON.stringify(rows, null, 2),
    );
  });
