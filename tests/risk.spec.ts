import { test, expect } from '@playwright/test';
import { openSidebarGroup } from './e2e/helpers/sidebar';

test('Criar avaliação de risco', async ({ page }) => {
  // The suite signs in once in global setup (TEST_USER_*) and reuses that session;
  // the fictitious account this test used to type in does not exist in any environment.
  await page.goto('/');
  await expect(page.locator('#main-content')).toBeVisible({ timeout: 15000 });
  // Incidents, risks and audits live in the "Compliance" area of the side menu, which
  // starts collapsed (one area open at a time).
  await openSidebarGroup(page, /Expandir .*Compliance/);

  await page.getByRole('link', { name: /riscos/i }).click();
  await page.getByRole('button', { name: /nova avaliação/i }).click();
  await page.getByLabel('Título').fill('Risco de Propulsão');
  await page.getByLabel('Probabilidade').selectOption('Alta');
  await page.getByLabel('Impacto').selectOption('Crítico');
  await page.getByRole('button', { name: /salvar/i }).click();

  await expect(page.getByText('Avaliação registrada com sucesso')).toBeVisible();
});