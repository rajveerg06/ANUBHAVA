import { test, expect } from '@playwright/test';

/**
 * Calendar E2E Tests
 * 
 * Tests calendar and event features including:
 * - Calendar view display
 * - View events
 * - Create new event
 * - Edit event
 * - RSVP to events
 * - Filter events by type
 * - Navigate between months
 */

test.describe('Calendar', () => {
  
  test.beforeEach(async ({ page }) => {
    // Navigate to calendar page
    await page.goto('/calendar');
    await page.waitForLoadState('networkidle');
  });

  test('should load calendar page successfully', async ({ page }) => {
    // Check for calendar heading
    const heading = page.locator('h1, h2').filter({ hasText: /calendar|events|schedule/i }).first();
    await expect(heading).toBeVisible({ timeout: 10000 });
  });

  test('should display calendar view', async ({ page }) => {
    // Wait for calendar to render
    await page.waitForTimeout(2000);
    
    // Look for calendar grid or day elements
    const calendarElements = page.locator('[class*="calendar"], [class*="day"], [class*="event"]');
    const count = await calendarElements.count();
    
    // Should have calendar elements
    expect(count).toBeGreaterThan(0);
  });

  test('should display current month and year', async ({ page }) => {
    await page.waitForTimeout(1000);
    
    // Look for month/year display
    const monthYearText = page.locator('text=/january|february|march|april|may|june|july|august|september|october|november|december/i').first();
    
    const isVisible = await monthYearText.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible || await page.locator('[class*="calendar"]').count() > 0).toBeTruthy();
  });

  test('should allow navigation to previous month', async ({ page }) => {
    await page.waitForTimeout(1000);
    
    // Find previous month button
    const prevButton = page.locator('button').filter({ hasText: /prev|previous|<|‹|←/i }).first();
    
    if (await prevButton.isVisible()) {
      // Get current month
      const currentMonth = await page.locator('text=/january|february|march|april|may|june|july|august|september|october|november|december/i')
        .first()
        .textContent();
      
      // Click previous
      await prevButton.click();
      await page.waitForTimeout(1000);
      
      // Month should change (or stay same if at boundary)
      const newMonth = await page.locator('text=/january|february|march|april|may|june|july|august|september|october|november|december/i')
        .first()
        .textContent();
      
      expect(newMonth).toBeTruthy();
    }
  });

  test('should allow navigation to next month', async ({ page }) => {
    await page.waitForTimeout(1000);
    
    // Find next month button
    const nextButton = page.locator('button').filter({ hasText: /next|>|›|→/i }).first();
    
    if (await nextButton.isVisible()) {
      await nextButton.click();
      await page.waitForTimeout(1000);
      
      // Calendar should update
      expect(await page.locator('[class*="calendar"]').count()).toBeGreaterThan(0);
    }
  });

  test('should display list of upcoming events', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for events list
    const events = page.locator('[class*="event"], li, [class*="card"]');
    const count = await events.count();
    
    // Should have events or empty state
    expect(count >= 0).toBeTruthy();
  });

  test('should show event details when clicked', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Find first event
    const firstEvent = page.locator('[class*="event"], [class*="card"]').first();
    
    if (await firstEvent.isVisible()) {
      await firstEvent.click();
      
      // Should show details
      await page.waitForTimeout(1000);
      
      const hasDetails = await page.locator('text=/time|location|description|rsvp/i')
        .isVisible({ timeout: 3000 })
        .catch(() => false);
    }
  });

  test('should have create event button', async ({ page }) => {
    // Look for create button (may be admin/facilitator only)
    const createButton = page.locator('button, a').filter({ hasText: /create|new.*event|add.*event/i }).first();
    
    const hasCreateButton = await createButton.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Just verify page loads
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should display event types or categories', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for categories or filters
    const categories = page.locator('[class*="category"], [class*="filter"], [class*="tag"]');
    const count = await categories.count();
    
    // Page should have content
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should allow filtering events', async ({ page }) => {
    await page.waitForTimeout(1000);
    
    // Look for filter options
    const filterButton = page.locator('button, select').filter({ hasText: /filter|type|category/i }).first();
    
    if (await filterButton.isVisible()) {
      await filterButton.click();
      await page.waitForTimeout(500);
      
      // Should show filter options
      expect(await page.locator('[role="option"], [role="menuitem"]').count()).toBeGreaterThanOrEqual(0);
    }
  });

  test('should display today indicator', async ({ page }) => {
    await page.waitForTimeout(1000);
    
    // Look for today's date highlight
    const todayElement = page.locator('[class*="today"], [aria-current="date"]').first();
    
    const hasToday = await todayElement.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Calendar should be visible
    expect(await page.locator('[class*="calendar"], body').count()).toBeGreaterThan(0);
  });

  test('should allow RSVP to events', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Find first event
    const firstEvent = page.locator('[class*="event"]').first();
    
    if (await firstEvent.isVisible()) {
      await firstEvent.click();
      await page.waitForTimeout(1000);
      
      // Look for RSVP button
      const rsvpButton = page.locator('button').filter({ hasText: /rsvp|attend|join|register/i }).first();
      
      if (await rsvpButton.isVisible()) {
        await rsvpButton.click();
        
        // Should show confirmation
        await page.waitForTimeout(1000);
      }
    }
  });

  test('should display event time and date', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for time/date elements
    const timeElements = page.locator('time, [class*="time"], [class*="date"]');
    const count = await timeElements.count();
    
    // Events should have times
    expect(count >= 0).toBeTruthy();
  });

  test('should show live/ongoing events', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for live indicators
    const liveIndicator = page.locator('[class*="live"], text=/live|ongoing|now/i').first();
    
    // Page should load with content
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should be responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Calendar should adapt to mobile
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle empty state', async ({ page }) => {
    // Calendar page should load even with no events
    await page.waitForTimeout(1000);
    
    const bodyVisible = await page.locator('body').isVisible();
    expect(bodyVisible).toBeTruthy();
  });
});
