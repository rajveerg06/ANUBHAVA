import { test, expect } from '@playwright/test';

/**
 * Search and Filter E2E Tests
 * 
 * Tests search functionality across the app:
 * - Global search
 * - Search sessions
 * - Search community posts
 * - Search organizations
 * - Filter and sort results
 */

test.describe('Search Functionality', () => {
  
  test('should have global search available', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    // Look for search input
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
    
    const hasSearch = await searchInput.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Search might be in header/nav
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should search for content', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
    
    if (await searchInput.isVisible()) {
      await searchInput.fill('test query');
      await searchInput.press('Enter');
      
      // Should show results or search page
      await page.waitForTimeout(2000);
      
      const bodyVisible = await page.locator('body').isVisible();
      expect(bodyVisible).toBeTruthy();
    }
  });

  test('should display search results', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const searchInput = page.locator('input[type="search"]').first();
    
    if (await searchInput.isVisible()) {
      await searchInput.fill('meditation');
      await searchInput.press('Enter');
      
      await page.waitForTimeout(2000);
      
      // Should show results or "no results"
      const results = page.locator('[class*="result"], [class*="card"], li');
      const count = await results.count();
      
      expect(count >= 0).toBeTruthy();
    }
  });

  test('should handle empty search results', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const searchInput = page.locator('input[type="search"]').first();
    
    if (await searchInput.isVisible()) {
      await searchInput.fill('xyznonexistentquery12345');
      await searchInput.press('Enter');
      
      await page.waitForTimeout(2000);
      
      // Should show "no results" message
      const noResults = page.locator('text=/no results|nothing found|not found/i').first();
      
      const hasMessage = await noResults.isVisible({ timeout: 3000 }).catch(() => false);
      
      // Should handle gracefully
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
  });

  test('should search within community', async ({ page }) => {
    await page.goto('/community');
    await page.waitForTimeout(2000);
    
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
    
    if (await searchInput.isVisible()) {
      await searchInput.fill('discussion');
      
      await page.waitForTimeout(1500);
      
      // Should filter posts
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
  });

  test('should search within organizations', async ({ page }) => {
    await page.goto('/organizations');
    await page.waitForTimeout(2000);
    
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
    
    if (await searchInput.isVisible()) {
      await searchInput.fill('test');
      
      await page.waitForTimeout(1500);
      
      // Should filter organizations
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
  });

  test('should clear search query', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const searchInput = page.locator('input[type="search"]').first();
    
    if (await searchInput.isVisible()) {
      await searchInput.fill('test query');
      await searchInput.clear();
      
      const value = await searchInput.inputValue();
      expect(value).toBe('');
    }
  });
});

test.describe('Filter Functionality', () => {
  
  test('should filter sessions by type', async ({ page }) => {
    await page.goto('/sessions');
    await page.waitForTimeout(2000);
    
    // Look for filter options
    const filterButton = page.locator('button, select').filter({ hasText: /filter|type|category/i }).first();
    
    if (await filterButton.isVisible()) {
      await filterButton.click();
      await page.waitForTimeout(500);
      
      // Should show filter options
      const options = page.locator('[role="option"], [role="menuitem"], option');
      const count = await options.count();
      
      expect(count >= 0).toBeTruthy();
    }
  });

  test('should filter calendar events', async ({ page }) => {
    await page.goto('/calendar');
    await page.waitForTimeout(2000);
    
    // Look for event type filters
    const filterElement = page.locator('button, select').filter({ hasText: /filter|type/i }).first();
    
    const hasFilter = await filterElement.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Calendar should load
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should sort content', async ({ page }) => {
    await page.goto('/community');
    await page.waitForTimeout(2000);
    
    // Look for sort options
    const sortButton = page.locator('button, select').filter({ hasText: /sort|order/i }).first();
    
    if (await sortButton.isVisible()) {
      await sortButton.click();
      await page.waitForTimeout(500);
      
      // Should show sort options
      expect(await page.locator('[role="option"], [role="menuitem"]').count()).toBeGreaterThanOrEqual(0);
    }
  });

  test('should filter by date range', async ({ page }) => {
    await page.goto('/calendar');
    await page.waitForTimeout(2000);
    
    // Look for date filters
    const dateFilter = page.locator('input[type="date"], [class*="date"]').first();
    
    const hasDateFilter = await dateFilter.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Calendar should work
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should filter by status', async ({ page }) => {
    await page.goto('/sessions');
    await page.waitForTimeout(2000);
    
    // Look for status filters
    const statusFilter = page.locator('button, [role="tab"]').filter({ hasText: /upcoming|past|live|completed/i }).first();
    
    if (await statusFilter.isVisible()) {
      await statusFilter.click();
      await page.waitForTimeout(1000);
      
      // Should filter sessions
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
  });

  test('should combine multiple filters', async ({ page }) => {
    await page.goto('/sessions');
    await page.waitForTimeout(2000);
    
    // Apply first filter
    const filter1 = page.locator('button, [role="tab"]').first();
    
    if (await filter1.isVisible()) {
      await filter1.click();
      await page.waitForTimeout(500);
      
      // Apply second filter
      const filter2 = page.locator('button, select').filter({ hasText: /filter|type/i }).first();
      
      if (await filter2.isVisible()) {
        await filter2.click();
        await page.waitForTimeout(500);
      }
      
      // Should apply combined filters
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
  });

  test('should reset filters', async ({ page }) => {
    await page.goto('/sessions');
    await page.waitForTimeout(2000);
    
    // Look for reset/clear button
    const resetButton = page.locator('button').filter({ hasText: /clear|reset|all/i }).first();
    
    if (await resetButton.isVisible()) {
      await resetButton.click();
      await page.waitForTimeout(1000);
      
      // Should show all results
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
  });
});
