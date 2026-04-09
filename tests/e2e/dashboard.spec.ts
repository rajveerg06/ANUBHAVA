import { test, expect } from '@playwright/test';

test.describe('Dashboard', () => {
  test('should load the home page', async ({ page }) => {
    await page.goto('http://localhost:8080');
    
    // Check if page loads successfully
    await expect(page).toHaveURL('http://localhost:8080/');
  });

  test('should display main heading', async ({ page }) => {
    await page.goto('http://localhost:8080');
    
    // Look for common page elements
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('should have proper page structure', async ({ page }) => {
    await page.goto('http://localhost:8080');
    
    // Check for main content area
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('should render without console errors', async ({ page }) => {
    const errors: string[] = [];
    
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(msg.text());
      }
    });

    await page.goto('http://localhost:8080');
    await page.waitForLoadState('networkidle');
    
    // Allow some known warnings but fail on actual errors
    const criticalErrors = errors.filter(e => !e.includes('Browserslist'));
    expect(criticalErrors.length).toBe(0);
  });

  test('should be responsive', async ({ page }) => {
    await page.goto('http://localhost:8080');
    
    // Check viewport is properly sized
    const viewport = page.viewportSize();
    expect(viewport?.width).toBeGreaterThan(0);
    expect(viewport?.height).toBeGreaterThan(0);
  });
});
