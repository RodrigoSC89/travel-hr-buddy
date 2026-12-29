import { test, expect } from '@playwright/test';

test('Registrar auditoria SGSO com evidência', async ({ page }) => {
  // The suite signs in once in global setup (TEST_USER_*) and reuses that session;
  // the fictitious account this test used to type in does not exist in any environment.
  await page.goto('/');
  await expect(page.locator('#main-content')).toBeVisible({ timeout: 15000 });

  await page.getByRole('link', { name: /auditorias/i }).click();
  await page.getByRole('button', { name: /nova auditoria/i }).click();
  await page.getByLabel('Tipo de auditoria').selectOption('SGSO');
  await page.getByLabel('Embarcação').selectOption('Nautilus IX');
  await page.setInputFiles('input[type="file"]', 'tests/files/evidencia.jpg');
  await page.getByRole('button', { name: /registrar/i }).click();

  await expect(page.getByText('Auditoria registrada com sucesso')).toBeVisible();
});