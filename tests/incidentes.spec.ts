import { test, expect } from '@playwright/test';

test('Criar incidente com IA operacional', async ({ page }) => {
  // The suite signs in once in global setup (TEST_USER_*) and reuses that session;
  // the fictitious account this test used to type in does not exist in any environment.
  await page.goto('/');
  await expect(page.locator('#main-content')).toBeVisible({ timeout: 15000 });

  await page.getByRole('link', { name: /incidentes/i }).click();
  await page.getByRole('button', { name: /novo incidente/i }).click();
  await page.getByLabel('Descrição').fill('Falha de comunicação com ponte de comando');
  await page.getByLabel('Severidade').selectOption('Alta');
  await page.getByRole('button', { name: /gerar resposta IA/i }).click();

  await expect(page.getByText(/Recomendação da IA/)).toBeVisible();
});