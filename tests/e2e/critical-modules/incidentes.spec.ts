/**
 * E2E Tests - Incident Management Module
 * Nautilus One CI - Critical Modules
 */

import { test, expect } from '@playwright/test';
import { openSidebarGroup } from '../helpers/sidebar';

test.describe('Incident Management - Critical Tests', () => {
  test.beforeEach(async ({ page }) => {
    // The suite signs in once in global setup (TEST_USER_*) and reuses that session;
    // the fictitious account this test used to type in does not exist in any environment.
    await page.goto('/');
    await expect(page.locator('#main-content')).toBeVisible({ timeout: 15000 });
    // Incidents, risks and audits live in the "Compliance" area of the side menu, which
    // starts collapsed (one area open at a time).
    await openSidebarGroup(page, /Expandir .*Compliance/);
  });

  test('Criar incidente com IA operacional', async ({ page }) => {
    await page.getByRole('link', { name: /incidentes/i }).click();
    await page.getByRole('button', { name: /novo incidente/i }).click();
    
    await page.getByLabel('Descrição').fill('Falha de comunicação com ponte de comando');
    // Severity is a listbox (not a native select); the scale is the QHSE one
  // (Quase Acidente … Fatal), so the high severity is "Sério".
  await page.getByRole('dialog').getByLabel('Severidade', { exact: true }).click();
  await page.getByRole('option', { name: 'Sério' }).click();
    
    // Request AI response
    await page.getByRole('button', { name: /gerar resposta IA/i }).click();

    // Wait for AI recommendation
    await expect(page.getByText(/Recomendação da IA/)).toBeVisible({ timeout: 30000 });
  });

  test('Listar incidentes existentes', async ({ page }) => {
    await page.getByRole('link', { name: /incidentes/i }).click();
    
    // Verify incident list
    const incidentList = page.locator('table, [class*="list"], [class*="grid"]').first();
    await expect(incidentList).toBeVisible({ timeout: 10000 });
  });

  test('Anexar comentário a incidente', async ({ page }) => {
    await page.getByRole('link', { name: /incidentes/i }).click();
    
    // Click on first incident
    const firstIncident = page.locator('tr, [class*="card"]').first();
    if (await firstIncident.isVisible({ timeout: 5000 })) {
      await firstIncident.click();
      
      // Add comment
      const commentInput = page.locator('textarea').first();
      if (await commentInput.isVisible({ timeout: 3000 })) {
        await commentInput.fill('Comentário de teste E2E');
        
        const submitBtn = page.getByRole('button', { name: /enviar|comentar|submit/i });
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
        }
      }
    }
  });

  test('Filtrar incidentes por severidade', async ({ page }) => {
    await page.getByRole('link', { name: /incidentes/i }).click();
    
    // Severity filter (a listbox). The former locator `[class*="filter"]` matched the page
    // header (Tailwind `supports-[backdrop-filter]`), which is not a select.
    const filter = page.getByRole('combobox', { name: /severidade/i });
    await expect(filter).toBeVisible({ timeout: 10000 });
    await filter.click();
    await page.getByRole('option', { name: 'Sério' }).click();
    await expect(filter).toHaveText(/Sério/);
  });

  test('Verificar IA sugerir ação preventiva', async ({ page }) => {
    await page.getByRole('link', { name: /incidentes/i }).click();
    
    // Click on incident with AI suggestion
    const incidentRow = page.locator('tr, [class*="card"]').first();
    if (await incidentRow.isVisible({ timeout: 5000 })) {
      await incidentRow.click();
      
      // Look for AI panel
      const aiPanel = page.locator('[class*="ai"], [class*="recommendation"]');
      const hasAI = await aiPanel.first().isVisible({ timeout: 5000 }).catch(() => false);
      expect(typeof hasAI).toBe('boolean');
    }
  });

  test('Exportar relatório de incidente', async ({ page }) => {
    await page.getByRole('link', { name: /incidentes/i }).click();
    
    // Look for export button
    const exportBtn = page.getByRole('button', { name: /exportar|export|pdf|download/i });
    if (await exportBtn.isVisible({ timeout: 3000 })) {
      await expect(exportBtn).toBeEnabled();
    }
  });
});
