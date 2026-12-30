import { test, expect } from '@playwright/test';
import { openSidebarGroup } from './e2e/helpers/sidebar';

test('Registrar auditoria SGSO com evidência', async ({ page }) => {
  // The suite signs in once in global setup (TEST_USER_*) and reuses that session;
  // the fictitious account this test used to type in does not exist in any environment.
  await page.goto('/');
  await expect(page.locator('#main-content')).toBeVisible({ timeout: 15000 });
  // Incidents, risks and audits live in the "Compliance" area of the side menu, which
  // starts collapsed (one area open at a time).
  await openSidebarGroup(page, /Expandir .*Compliance/);

  await page.getByRole('link', { name: /auditorias/i }).click();
  await page.getByRole('button', { name: /nova auditoria/i }).click();
  await page.getByLabel('Tipo de auditoria').selectOption('SGSO');
  // First registered vessel ("Nautilus IX" does not exist in any environment).
  // Scoped to the dialog: the header also has a vessel picker ("Selecionar embarcação").
  await page.getByRole('dialog').getByLabel('Embarcação').selectOption({ index: 1 });
  await page.setInputFiles('input[type="file"]', 'tests/files/evidencia.jpg');
  await page.getByRole('button', { name: /registrar/i }).click();

  await expect(page.getByText('Auditoria registrada com sucesso')).toBeVisible();
});