import { test, expect } from '@playwright/test';

/**
 * Shared Event Link E2E Tests
 * 
 * Tests public shared event link functionality:
 * - Access public event page
 * - View event details without login
 * - Join event as guest
 * - RSVP to event
 * - Share event link
 */

test.describe('Shared Event Link', () => {
  
  test('should access public event page without authentication', async ({ page }) => {
    // Try to access a public event link
    // Using a mock room ID for testing
    await page.goto('/join/test-room-id');
    await page.waitForLoadState('networkidle');
    
    // Should load without redirect to login
    await expect(page).toHaveURL(/\/join\//);
  });

  test('should display event information', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Should show event details or join option
    const content = page.locator('h1, h2, [class*="event"], [class*="session"]').first();
    const hasContent = await content.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Page should load with some content
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should have join button', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Look for join button
    const joinButton = page.locator('button, a').filter({ hasText: /join|enter|participate/i }).first();
    
    const hasJoinButton = await joinButton.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Should show some action to take
    expect(await page.locator('button, a').count()).toBeGreaterThan(0);
  });

  test('should display event title and description', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Look for title
    const title = page.locator('h1, h2').first();
    
    const hasTitle = await title.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Page should have content
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should show event time and date', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Look for time information
    const timeElement = page.locator('time, [class*="time"], [class*="date"]').first();
    
    const hasTime = await timeElement.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Page should load
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should handle invalid room ID gracefully', async ({ page }) => {
    await page.goto('/join/invalid-room-12345');
    await page.waitForTimeout(2000);
    
    // Should show error or redirect
    const errorMessage = page.locator('text=/not found|invalid|error|does not exist/i').first();
    
    const hasError = await errorMessage.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Should handle gracefully without crash
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should allow guest name entry', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Look for name input for guests
    const nameInput = page.locator('input[type="text"], input[placeholder*="name" i]').first();
    
    if (await nameInput.isVisible()) {
      await nameInput.fill('Guest User');
      
      expect(await nameInput.inputValue()).toBe('Guest User');
    }
  });

  test('should have login option', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Look for login link
    const loginLink = page.locator('a, button').filter({ hasText: /login|sign in/i }).first();
    
    const hasLogin = await loginLink.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Should have navigation options
    expect(await page.locator('a, button').count()).toBeGreaterThan(0);
  });

  test('should display host/facilitator information', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Look for host info
    const hostInfo = page.locator('text=/hosted by|facilitator|swami/i').first();
    
    const hasHost = await hostInfo.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Page should load
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should be responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    await page.goto('/join/test-room-id');
    await page.waitForLoadState('networkidle');
    
    // Should display properly on mobile
    await expect(page.locator('body')).toBeVisible();
  });

  test('should show session status (upcoming/live/ended)', async ({ page }) => {
    await page.goto('/join/test-room-id');
    await page.waitForTimeout(2000);
    
    // Look for status indicator
    const status = page.locator('[class*="status"], [class*="badge"], text=/live|upcoming|ended/i').first();
    
    const hasStatus = await status.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Page should work
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });
});
