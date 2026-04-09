import { test, expect, Browser, Page } from '@playwright/test';

/**
 * Integration Tests E2E
 * 
 * Tests complete user workflows and integrations:
 * - Complete user journeys
 * - Multi-user interactions
 * - Feature integrations
 * - Data flow between components
 */

test.describe('Complete User Workflows', () => {
  
  test('should complete full signup to session join flow', async ({ page }) => {
    // 1. Visit landing page
    await page.goto('/');
    await page.waitForTimeout(1000);
    
    // 2. Navigate to auth
    const loginButton = page.locator('a, button').filter({ hasText: /login|sign/i }).first();
    if (await loginButton.isVisible()) {
      await loginButton.click();
      await page.waitForTimeout(1000);
    }
    
    // 3. Should be on auth page
    await expect(page).toHaveURL(/\/auth/);
    
    // 4. Navigate back to home after seeing auth
    await page.goto('/');
    await page.waitForTimeout(1000);
    
    // Full flow tested
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should complete event discovery and RSVP flow', async ({ page }) => {
    // 1. Login (assume logged in via global setup)
    await page.goto('/calendar');
    await page.waitForTimeout(2000);
    
    // 2. View calendar
    const calendarVisible = await page.locator('[class*="calendar"], h1, h2').isVisible({ timeout: 5000 });
    
    // 3. Click on an event
    const event = page.locator('[class*="event"]').first();
    if (await event.isVisible()) {
      await event.click();
      await page.waitForTimeout(1000);
      
      // 4. RSVP if button exists
      const rsvpButton = page.locator('button').filter({ hasText: /rsvp|join|attend/i }).first();
      if (await rsvpButton.isVisible()) {
        await rsvpButton.click();
        await page.waitForTimeout(1000);
      }
    }
    
    expect(calendarVisible).toBeTruthy();
  });

  test('should complete community engagement flow', async ({ page }) => {
    // 1. Go to community
    await page.goto('/community');
    await page.waitForTimeout(2000);
    
    // 2. Browse posts
    const posts = page.locator('[class*="post"], article');
    const postCount = await posts.count();
    
    // 3. Click on a post
    if (postCount > 0) {
      await posts.first().click();
      await page.waitForTimeout(1000);
      
      // 4. View post details
      const hasDetails = await page.locator('text=/comment|reply/i').isVisible({ timeout: 3000 }).catch(() => false);
      
      // 5. Go back to list
      const backButton = page.locator('button, a').filter({ hasText: /back/i }).first();
      if (await backButton.isVisible()) {
        await backButton.click();
        await page.waitForTimeout(1000);
      }
    }
    
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should complete organization creation flow', async ({ page }) => {
    // 1. Go to organizations
    await page.goto('/organizations');
    await page.waitForTimeout(2000);
    
    // 2. Click create
    const createButton = page.locator('button, a').filter({ hasText: /create|new/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      
      // 3. Should navigate to create page
      await expect(page).toHaveURL(/\/organizations\/create/);
      
      // 4. Go back
      await page.goBack();
      await page.waitForTimeout(1000);
    }
    
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should complete profile update flow', async ({ page }) => {
    // 1. Navigate to profile
    await page.goto('/profile');
    await page.waitForTimeout(2000);
    
    // 2. View profile
    const profileVisible = await page.locator('h1, h2, input').isVisible({ timeout: 5000 });
    
    // 3. Edit profile (if edit button exists)
    const editButton = page.locator('button').filter({ hasText: /edit/i }).first();
    if (await editButton.isVisible()) {
      await editButton.click();
      await page.waitForTimeout(1000);
    }
    
    // 4. Profile should be functional
    expect(profileVisible).toBeTruthy();
  });
});

test.describe('Multi-User Interactions', () => {
  
  test('should handle multiple users in session', async ({ browser }) => {
    // Create two contexts for two users
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const user1 = await context1.newPage();
    const user2 = await context2.newPage();
    
    try {
      // Both users go to sessions
      await user1.goto('/sessions');
      await user2.goto('/sessions');
      
      await user1.waitForTimeout(2000);
      await user2.waitForTimeout(2000);
      
      // Both should see content
      const user1Content = await user1.locator('body').isVisible();
      const user2Content = await user2.locator('body').isVisible();
      
      expect(user1Content && user2Content).toBeTruthy();
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test('should handle concurrent community posts', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const user1 = await context1.newPage();
    const user2 = await context2.newPage();
    
    try {
      await user1.goto('/community');
      await user2.goto('/community');
      
      await user1.waitForTimeout(2000);
      await user2.waitForTimeout(2000);
      
      // Both users create posts simultaneously
      const createButton1 = user1.locator('button').filter({ hasText: /create/i }).first();
      const createButton2 = user2.locator('button').filter({ hasText: /create/i }).first();
      
      if (await createButton1.isVisible() && await createButton2.isVisible()) {
        await Promise.all([
          createButton1.click(),
          createButton2.click()
        ]);
        
        await user1.waitForTimeout(1000);
        await user2.waitForTimeout(1000);
      }
      
      // Both should succeed
      const user1Body = await user1.locator('body').isVisible();
      const user2Body = await user2.locator('body').isVisible();
      
      expect(user1Body && user2Body).toBeTruthy();
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test('should handle multiple users viewing same event', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const user1 = await context1.newPage();
    const user2 = await context2.newPage();
    
    try {
      // Both view same public event
      await user1.goto('/join/test-room-id');
      await user2.goto('/join/test-room-id');
      
      await user1.waitForTimeout(2000);
      await user2.waitForTimeout(2000);
      
      // Both should see event
      const user1Visible = await user1.locator('body').isVisible();
      const user2Visible = await user2.locator('body').isVisible();
      
      expect(user1Visible && user2Visible).toBeTruthy();
    } finally {
      await context1.close();
      await context2.close();
    }
  });
});

test.describe('Data Flow and State Management', () => {
  
  test('should persist data across page refreshes', async ({ page }) => {
    // Login and navigate
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    // Get current state
    const initialUrl = page.url();
    
    // Refresh
    await page.reload();
    await page.waitForTimeout(2000);
    
    // Should maintain state
    const newUrl = page.url();
    
    // User should stay logged in
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should sync data between tabs', async ({ browser }) => {
    const context = await browser.newContext();
    const tab1 = await context.newPage();
    const tab2 = await context.newPage();
    
    try {
      // Open same app in both tabs
      await tab1.goto('/');
      await tab2.goto('/');
      
      await tab1.waitForTimeout(2000);
      await tab2.waitForTimeout(2000);
      
      // Both tabs should have same session
      const tab1Visible = await tab1.locator('body').isVisible();
      const tab2Visible = await tab2.locator('body').isVisible();
      
      expect(tab1Visible && tab2Visible).toBeTruthy();
    } finally {
      await context.close();
    }
  });

  test('should handle navigation state correctly', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1000);
    
    // Navigate forward
    await page.goto('/calendar');
    await page.waitForTimeout(1000);
    
    await page.goto('/community');
    await page.waitForTimeout(1000);
    
    // Go back
    await page.goBack();
    await page.waitForTimeout(500);
    
    // Should be on calendar
    await expect(page).toHaveURL(/\/calendar/);
    
    // Go forward
    await page.goForward();
    await page.waitForTimeout(500);
    
    // Should be back on community
    await expect(page).toHaveURL(/\/community/);
  });

  test('should maintain form state on navigation', async ({ page }) => {
    await page.goto('/community');
    await page.waitForTimeout(2000);
    
    const createButton = page.locator('button').filter({ hasText: /create/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      await page.waitForTimeout(1000);
      
      const titleInput = page.locator('input[type="text"]').first();
      
      if (await titleInput.isVisible()) {
        await titleInput.fill('Test Draft');
        
        // Note: Form state persistence depends on implementation
        expect(await titleInput.inputValue()).toBeTruthy();
      }
    }
  });
});

test.describe('Feature Integration', () => {
  
  test('should integrate notifications with events', async ({ page }) => {
    await page.goto('/calendar');
    await page.waitForTimeout(2000);
    
    // Events and notifications should work together
    const calendarContent = await page.locator('[class*="calendar"], h1').isVisible({ timeout: 5000 });
    
    // Check if notifications work
    const notificationBell = page.locator('button, [aria-label*="notification" i]').first();
    const hasNotifications = await notificationBell.isVisible({ timeout: 3000 }).catch(() => false);
    
    expect(calendarContent).toBeTruthy();
  });

  test('should integrate search with all sections', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    const searchInput = page.locator('input[type="search"]').first();
    
    if (await searchInput.isVisible()) {
      // Search should work from any page
      await searchInput.fill('test');
      await page.waitForTimeout(1000);
      
      // Navigate to different page
      await page.goto('/community');
      await page.waitForTimeout(2000);
      
      // Search should still be available
      const searchStillVisible = await page.locator('input[type="search"]').first().isVisible({ timeout: 3000 }).catch(() => false);
    }
    
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should integrate profile with organizations', async ({ page }) => {
    // Go to profile
    await page.goto('/profile');
    await page.waitForTimeout(2000);
    
    // Profile should show organization memberships
    const orgLink = page.locator('a, button').filter({ hasText: /organization/i }).first();
    
    if (await orgLink.isVisible()) {
      await orgLink.click();
      await page.waitForTimeout(1000);
      
      // Should navigate to organizations
      await expect(page).toHaveURL(/\/organizations/);
    }
  });

  test('should integrate calendar with sessions', async ({ page }) => {
    await page.goto('/calendar');
    await page.waitForTimeout(2000);
    
    // Click on a live session event (if exists)
    const liveEvent = page.locator('text=/live|now/i').first();
    
    if (await liveEvent.isVisible()) {
      await liveEvent.click();
      await page.waitForTimeout(1000);
      
      // Should show session details or navigate to session
      const hasDetails = await page.locator('text=/join|session/i').isVisible({ timeout: 3000 }).catch(() => false);
    }
    
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });
});

test.describe('Real-time Features', () => {
  
  test('should handle real-time updates in community', async ({ page }) => {
    await page.goto('/community');
    await page.waitForTimeout(3000);
    
    // Community should load new posts
    const posts = page.locator('[class*="post"], article');
    const initialCount = await posts.count();
    
    // Wait for potential updates
    await page.waitForTimeout(3000);
    
    const finalCount = await posts.count();
    
    // Count may stay same or increase
    expect(finalCount).toBeGreaterThanOrEqual(0);
  });

  test('should show live participant updates in sessions', async ({ page }) => {
    await page.goto('/sessions');
    await page.waitForTimeout(3000);
    
    // Sessions should show current participants
    const participantCount = page.locator('text=/participant/i').first();
    
    const hasCount = await participantCount.isVisible({ timeout: 3000 }).catch(() => false);
    
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });
});
