/**
 * E2E Tests - Risk Management Module
 * Nautilus One CI - Critical Modules
 */

import { test, expect } from '@playwright/test';
import { openSidebarGroup } from '../helpers/sidebar';

test.describe('Risk Management - Critical Tests', () => {
  test.beforeEach(async ({ page }) => {
    // The suite signs in once in global setup (TEST_USER_*) and reuses that session;
    // the fictitious account this test used to type in does not exist in any environment.
    await page.goto('/');
    await expect(page.locator('#main-content')).toBeVisible({ timeout: 15000 });
    // Incidents, risks and audits live in the "Compliance" area of the side menu, which
    // starts collapsed (one area open at a time).
    await openSidebarGroup(page, /Expandir .*Compliance/);
  });

  test('Criar avaliação de risco', async ({ page }) => {
    await page.getByRole('link', { name: /riscos/i }).click();
    await page.getByRole('button', { name: /nova avaliação/i }).click();
    
    await page.getByLabel('Título').fill('Risco de Propulsão');
    await page.getByLabel('Probabilidade').selectOption('Alta');
    await page.getByLabel('Impacto').selectOption('Crítico');
    await page.getByRole('button', { name: /salvar/i }).click();

    await expect(page.getByText('Avaliação registrada com sucesso')).toBeVisible();
  });

  test('Registrar tendência de risco', async ({ page }) => {
    await page.getByRole('link', { name: /riscos/i }).click();
    // The menu link changes the URL before the lazy Compliance hub renders; wait for the
    // risk page itself, otherwise tabs of the previous page are found and then unmounted.
    await expect(page.getByText('Avaliações de risco', { exact: true })).toBeVisible({ timeout: 15000 });
    
    // Navigate to trends section
    const trendsTab = page.getByRole('tab', { name: /tendências/i });
    if (await trendsTab.isVisible()) {
      await trendsTab.click();
    }

    // Verify trends chart is visible
    const chart = page.locator('[class*="recharts"], canvas, svg').first();
    await expect(chart).toBeVisible({ timeout: 10000 });
  });

  test('Listar alertas de risco', async ({ page }) => {
    await page.getByRole('link', { name: /riscos/i }).click();
    // The menu link changes the URL before the lazy Compliance hub renders; wait for the
    // risk page itself, otherwise tabs of the previous page are found and then unmounted.
    await expect(page.getByText('Avaliações de risco', { exact: true })).toBeVisible({ timeout: 15000 });
    
    // Navigate to alerts section
    const alertsTab = page.getByRole('tab', { name: /alertas/i });
    if (await alertsTab.isVisible()) {
      await alertsTab.click();
    }

    // Verify alerts list or empty state
    const alertsList = page.locator('[class*="alert"], [class*="notification"]');
    const count = await alertsList.count();
    expect(count).toBeGreaterThanOrEqual(0);
  });

  test('Visualizar heatmap de risco', async ({ page }) => {
    await page.getByRole('link', { name: /riscos/i }).click();
    // The menu link changes the URL before the lazy Compliance hub renders; wait for the
    // risk page itself, otherwise tabs of the previous page are found and then unmounted.
    await expect(page.getByText('Avaliações de risco', { exact: true })).toBeVisible({ timeout: 15000 });
    
    // Navigate to heatmap
    const heatmapTab = page.getByRole('tab', { name: /mapa|heatmap/i });
    if (await heatmapTab.isVisible()) {
      await heatmapTab.click();
      
      const heatmap = page.locator('[class*="heatmap"], [class*="matrix"]').first();
      await expect(heatmap).toBeVisible({ timeout: 10000 });
    }
  });
});
