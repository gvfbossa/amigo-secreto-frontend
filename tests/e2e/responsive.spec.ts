import { expect, test } from '@playwright/test';
import { mockApi } from './auth-fixtures';

const viewports = [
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

for (const [width, height] of viewports) {
  test('home e navegação sem quebra de CTA em ' + width + 'x' + height, async ({ page }) => {
    await mockApi(page);
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    const cta = page.locator('.hero-actions').getByRole('link', { name: 'Criar meu grupo' });
    // Mede o texto real: altura de uma linha, sem depender da classe CSS usada.
    const label = await cta.evaluate((element) => {
      const text = [...element.childNodes].find(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
      );
      if (!text) throw new Error('CTA sem texto');
      const range = document.createRange();
      range.selectNode(text);
      return {
        height: range.getBoundingClientRect().height,
        lineHeight: parseFloat(getComputedStyle(element).lineHeight),
      };
    });
    expect(label.height).toBeLessThanOrEqual(label.lineHeight + 1);
    if (width < 768) {
      const size = await cta.boundingBox();
      expect(size!.height).toBeGreaterThanOrEqual(44);
      // Em telas convencionais, parte substancial da ilustração aparece sem scroll.
      if (height >= 640) {
        const mascot = await page.locator('.mascot').boundingBox();
        expect(mascot!.y).toBeLessThan(height - 150);
      }
      await page.getByRole('button', { name: 'Abrir navegação' }).click();
      await expect(page.getByRole('navigation', { name: 'Navegação móvel' })).toBeVisible();
      await page
        .getByRole('navigation', { name: 'Navegação móvel' })
        .getByRole('link', { name: 'Criar grupo' })
        .click();
      await expect(page.getByRole('navigation', { name: 'Navegação móvel' })).toHaveCount(0);
    } else {
      await cta.click();
    }
    await expect(page.getByLabel('Nome do grupo')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });
}
