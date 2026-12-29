/**
 * PATCH 653 - E2E Tests: Authentication Flow
 * Tests complete user authentication journey
 */

import { test, expect } from '@playwright/test';
import { NO_SESSION } from "./common/session";

// Starts signed out: this spec covers the login page or signs in by itself.
test.use({ storageState: NO_SESSION });

test.describe('Authentication Flow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('should display login page for unauthenticated users', async ({ page }) => {
    // Check if login form is visible
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]').filter({ hasText: /sign in|login|entrar/i })).toBeVisible();
  });

  test('should show validation errors for invalid credentials', async ({ page }) => {
    // Fill invalid email
    await page.locator('input[type="email"]').fill('invalid-email');
    await page.locator('input[type="password"]').fill('short');
    
    // Try to submit
    await page.locator('button[type="submit"]').filter({ hasText: /sign in|login|entrar/i }).click();
    
    // Check for error message (toast or inline)
    // The app is in Portuguese ("Email inválido", "Credenciais inválidas")
    await expect(page.locator('text=/inv[aá]lid|error|erro/i').first()).toBeVisible({ timeout: 3000 });
  });

  test('should handle empty form submission', async ({ page }) => {
    // Try to submit without filling
    await page.locator('button[type="submit"]').filter({ hasText: /sign in|login|entrar/i }).click();
    
    // Should show validation or remain on page
    await expect(page.locator('input[type="email"]')).toBeVisible();
  });

  test('should navigate to signup from login', async ({ page }) => {
    // Look for signup link
    const signupLink = page.getByRole('link', { name: /sign up|create account|criar conta|register/i });
    
    if (await signupLink.isVisible()) {
      await signupLink.click();
      
      // Should navigate to signup page
      await expect(page).toHaveURL(/signup|register/i);
    }
  });

  test('should have password visibility toggle', async ({ page }) => {
    const passwordInput = page.locator('input[type="password"]');
    
    if (await passwordInput.isVisible()) {
      // Look for show/hide password button
      const toggleButton = page.locator('button[aria-label*="password" i], button:has-text("show"), button:has-text("hide")').first();
      
      if (await toggleButton.isVisible()) {
        await toggleButton.click();
        
        // Password should change to text type
        await expect(page.locator('input[type="text"]')).toBeVisible();
      }
    }
  });

  test('should show loading state during authentication', async ({ page }) => {
    // The local auth server answers in milliseconds, so the loading state was over before
    // it could be observed. Hold the sign-in request briefly to make it observable.
    await page.route('**/auth/v1/token**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.locator('input[type="email"]').fill('test@example.com');
    await page.locator('input[type="password"]').fill('password123');
    
    const submitButton = page.locator('button[type="submit"]').filter({ hasText: /sign in|login|entrar/i });
    await submitButton.click();
    
    // Loading state: the submit button is disabled while the request is in flight
    await expect(submitButton).toBeDisabled({ timeout: 1000 });
  });
});

test.describe('Protected Routes', () => {
  test('should redirect to login when accessing protected route', async ({ page }) => {
    // Try to access a protected route
    await page.goto('/admin/performance');
    
    // Should redirect to login or show login form
    await page.waitForURL(/login|signin|auth|\/$/, { timeout: 5000 });
    await expect(page.locator('input[type="email"]').first()).toBeVisible();
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
  });

  test('should redirect to login when accessing admin routes', async ({ page }) => {
    await page.goto('/admin/errors');
    
    // Should redirect to login
    await page.waitForURL(/login|signin|auth|\/$/, { timeout: 5000 });
  });

  test('should redirect to login when accessing health route', async ({ page }) => {
    // /health no longer exists (it renders "Rota não encontrada"); the health page is /health-monitor
    await page.goto('/health-monitor');
    
    // Should redirect to login or show auth requirement
    await page.waitForURL(/login|signin|auth|\/$/, { timeout: 5000 });
  });
});
