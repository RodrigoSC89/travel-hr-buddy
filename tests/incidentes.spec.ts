import { test, expect } from '@playwright/test';
import { openSidebarGroup } from './e2e/helpers/sidebar';

test('Criar incidente com IA operacional', async ({ page }) => {
  // The suite signs in once in global setup (TEST_USER_*) and reuses that session;
  // the fictitious account this test used to type in does not exist in any environment.
  await page.goto('/');
  await expect(page.locator('#main-content')).toBeVisible({ timeout: 15000 });
  // Incidents, risks and audits live in the "Compliance" area of the side menu, which
  // starts collapsed (one area open at a time).
  await openSidebarGroup(page, /Expandir .*Compliance/);

  await page.getByRole('link', { name: /incidentes/i }).click();
  await page.getByRole('button', { name: /novo incidente/i }).click();
  await page.getByLabel('Descrição').fill('Falha de comunicação com ponte de comando');
  // Severity is a listbox (not a native select); the scale is the QHSE one
  // (Quase Acidente … Fatal), so the high severity is "Sério".
  await page.getByRole('dialog').getByLabel('Severidade', { exact: true }).click();
  await page.getByRole('option', { name: 'Sério' }).click();
  await page.getByRole('button', { name: /gerar resposta IA/i }).click();

  await expect(page.getByText(/Recomendação da IA/)).toBeVisible();
});