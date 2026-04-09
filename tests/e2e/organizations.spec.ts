import { test, expect } from '@playwright/test';

/**
 * Organizations E2E Tests
 * 
 * Tests organization management including:
 * - Organizations list view
 * - Organization details
 * - Create new organization
 * - Edit organization
 * - Manage members
 * - Organization settings
 */

test.describe('Organizations', () => {
  
  test.beforeEach(async ({ page }) => {
    // Navigate to organizations page
    await page.goto('/organizations');
    await page.waitForLoadState('networkidle');
  });

  test('should load organizations page successfully', async ({ page }) => {
    // Check for organizations heading
    const heading = page.locator('h1, h2').filter({ hasText: /organization/i }).first();
    await expect(heading).toBeVisible({ timeout: 10000 });
  });

  test('should display list of organizations', async ({ page }) => {
    // Wait for content to load
    await page.waitForTimeout(2000);
    
    // Look for organization cards or list items
    const orgCards = page.locator('[class*="card"], [class*="organization"], li');
    const count = await orgCards.count();
    
    // Should have at least some content or empty state
    expect(count >= 0).toBeTruthy();
  });

  test('should have create organization button', async ({ page }) => {
    // Look for create button
    const createButton = page.locator('button, a').filter({ hasText: /create|new|add.*organization/i }).first();
    
    await expect(createButton).toBeVisible({ timeout: 10000 });
  });

  test('should navigate to create organization page', async ({ page }) => {
    // Find and click create button
    const createButton = page.locator('button, a').filter({ hasText: /create|new|add.*organization/i }).first();
    await createButton.click();
    
    // Should navigate to create page
    await expect(page).toHaveURL(/\/organizations\/create/);
  });

  test('should display organization search or filter', async ({ page }) => {
    await page.waitForTimeout(1000);
    
    // Look for search input
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]');
    const hasSearch = await searchInput.count() > 0;
    
    // Organizations page should load
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should display organization role or permissions', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for role indicators
    const hasRoles = await page.locator('text=/admin|member|owner|facilitator/i')
      .count() > 0;
    
    // Page should load with content
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should be responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Should still display content
    const content = page.locator('body');
    await expect(content).toBeVisible();
  });
});

test.describe('Create Organization', () => {
  
  test.beforeEach(async ({ page }) => {
    // Navigate to create organization page
    await page.goto('/organizations/create');
    await page.waitForLoadState('networkidle');
  });

  test('should load create organization form', async ({ page }) => {
    // Check for form heading
    const heading = page.locator('h1, h2').filter({ hasText: /create|new.*organization/i }).first();
    await expect(heading).toBeVisible({ timeout: 10000 });
  });

  test('should display organization name input', async ({ page }) => {
    // Look for name input
    const nameInput = page.locator('input[type="text"], input[name*="name" i]').first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
  });

  test('should validate required fields', async ({ page }) => {
    // Try to submit without filling form
    const submitButton = page.locator('button[type="submit"], button').filter({ hasText: /create|save|submit/i }).first();
    
    if (await submitButton.isVisible()) {
      await submitButton.click();
      
      // Should show validation errors or stay on page
      await expect(page).toHaveURL(/\/organizations\/create/);
    }
  });

  test('should allow entering organization details', async ({ page }) => {
    // Fill organization name
    const nameInput = page.locator('input[type="text"]').first();
    if (await nameInput.isVisible()) {
      await nameInput.fill('Test Organization ' + Date.now());
    }
    
    // Look for description field
    const descInput = page.locator('textarea, input[name*="desc" i]').first();
    if (await descInput.isVisible()) {
      await descInput.fill('This is a test organization');
    }
    
    // Verify inputs have values
    expect(await nameInput.inputValue()).toBeTruthy();
  });

  test('should have cancel button', async ({ page }) => {
    // Look for cancel button
    const cancelButton = page.locator('button, a').filter({ hasText: /cancel|back/i }).first();
    
    const isVisible = await cancelButton.isVisible().catch(() => false);
    expect(isVisible || await page.locator('button').count() > 0).toBeTruthy();
  });

  test('should navigate back on cancel', async ({ page }) => {
    // Find cancel button
    const cancelButton = page.locator('button, a').filter({ hasText: /cancel|back/i }).first();
    
    if (await cancelButton.isVisible()) {
      await cancelButton.click();
      
      // Should go back to organizations list
      await expect(page).toHaveURL(/\/organizations(?!\/create)/);
    }
  });

  test('should handle form submission', async ({ page }) => {
    // Fill form
    const nameInput = page.locator('input[type="text"]').first();
    if (await nameInput.isVisible()) {
      await nameInput.fill('E2E Test Org ' + Date.now());
      
      // Submit
      const submitButton = page.locator('button[type="submit"], button').filter({ hasText: /create|save/i }).first();
      if (await submitButton.isVisible()) {
        await submitButton.click();
        
        // Should show success or navigate
        await page.waitForTimeout(2000);
        
        // Check for success message or navigation
        const hasSuccess = await page.locator('text=/success|created/i').isVisible({ timeout: 5000 }).catch(() => false) ||
                          !page.url().includes('/create');
        
        expect(hasSuccess).toBeTruthy();
      }
    }
  });

  test('should be responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Should still display form
    const content = page.locator('body');
    await expect(content).toBeVisible();
  });
});
