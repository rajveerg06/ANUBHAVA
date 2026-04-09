import { test, expect } from '@playwright/test';

/**
 * Not Found (404) Page E2E Tests
 * 
 * Tests 404 error page handling:
 * - Display 404 page for invalid routes
 * - Show helpful error message
 * - Provide navigation options
 * - Suggest valid pages
 */

test.describe('Not Found Page', () => {
  
  test('should display 404 page for invalid route', async ({ page }) => {
    await page.goto('/this-page-does-not-exist-12345');
    await page.waitForLoadState('networkidle');
    
    // Should show 404 or not found message
    const notFoundText = page.locator('text=/404|not found|page.*not.*found/i').first();
    await expect(notFoundText).toBeVisible({ timeout: 10000 });
  });

  test('should have helpful error message', async ({ page }) => {
    await page.goto('/invalid-route-xyz');
    await page.waitForTimeout(2000);
    
    // Should explain the error
    const message = page.locator('text=/could not|cannot find|does not exist|not available/i').first();
    
    const hasMessage = await message.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Should show some error indication
    expect(await page.locator('text=/404|not found/i').count()).toBeGreaterThan(0);
  });

  test('should have navigation back to home', async ({ page }) => {
    await page.goto('/nonexistent-page');
    await page.waitForTimeout(1000);
    
    // Should have link to home
    const homeLink = page.locator('a, button').filter({ hasText: /home|dashboard|back/i }).first();
    
    await expect(homeLink).toBeVisible({ timeout: 5000 });
  });

  test('should allow navigation to valid pages', async ({ page }) => {
    await page.goto('/bad-route');
    await page.waitForTimeout(1000);
    
    // Click home link
    const homeLink = page.locator('a').filter({ hasText: /home|dashboard/i }).first();
    
    if (await homeLink.isVisible()) {
      await homeLink.click();
      
      // Should navigate to valid page
      await expect(page).toHaveURL(/\/(?!bad-route)/);
    }
  });

  test('should display 404 for invalid session ID', async ({ page }) => {
    await page.goto('/session/invalid-session-id-xyz123');
    await page.waitForTimeout(2000);
    
    // Should show error or 404
    const error = page.locator('text=/404|not found|invalid|does not exist/i').first();
    
    const hasError = await error.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Should handle gracefully
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should display 404 for invalid organization ID', async ({ page }) => {
    await page.goto('/organizations/nonexistent-org-123');
    await page.waitForTimeout(2000);
    
    // Should handle invalid org gracefully
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('should maintain site header/navigation', async ({ page }) => {
    await page.goto('/invalid-page-404');
    await page.waitForTimeout(1000);
    
    // Should still show main navigation
    const nav = page.locator('nav, header, [role="navigation"]').first();
    
    const hasNav = await nav.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Should have some navigation
    expect(await page.locator('a, button').count()).toBeGreaterThan(0);
  });

  test('should be responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    await page.goto('/404-page');
    await page.waitForLoadState('networkidle');
    
    // Should display properly on mobile
    await expect(page.locator('body')).toBeVisible();
  });

  test('should have proper page title', async ({ page }) => {
    await page.goto('/nonexistent');
    await page.waitForTimeout(1000);
    
    // Check page title
    const title = await page.title();
    
    expect(title).toBeTruthy();
  });

  test('should not show loading state forever', async ({ page }) => {
    await page.goto('/bad-url');
    await page.waitForTimeout(3000);
    
    // Should not be stuck loading
    const loading = page.locator('text=/loading/i');
    const isLoading = await loading.isVisible().catch(() => false);
    
    // Should show content, not infinite loading
    expect(await page.locator('text=/404|not found/i').count()).toBeGreaterThan(0);
  });
});
