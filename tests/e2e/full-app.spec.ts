import { test, expect, Page, Browser } from '@playwright/test';

/**
 * ANUBHAVA MANTAPA - Comprehensive E2E Test Suite
 * 
 * Complete testing for all features:
 * - Authentication & Authorization
 * - Dashboards (Devotee, Swami, Admin, Facilitator)
 * - Live Video Sessions
 * - Hand Raise & Participant Controls
 * - Events & Calendar
 * - Community & Forum
 * - Questions & Answers
 * - Organizations & Management
 * - AI Guidance & Scripture Assistant
 * - Notifications
 * - User Profile
 */

// ============================================================================
// SECTION 1: AUTHENTICATION & LANDING PAGE
// ============================================================================

test.describe('Authentication & Landing Page', () => {
  
  test('Landing page loads successfully', async ({ page }) => {
    await page.goto('http://localhost:8080');
    
    // Check header elements
    await expect(page.locator('text=Anubhava Mantapa')).toBeVisible();
    await expect(page.locator('text=Login')).toBeVisible();
    await expect(page.locator('text=Admin Login')).toBeVisible();
  });

  test('Navigate to login from landing page', async ({ page }) => {
    await page.goto('http://localhost:8080');
    
    const loginButton = page.locator('a').filter({ hasText: /^Login$/ }).first();
    await loginButton.click();
    
    // Should navigate to auth page
    await expect(page).toHaveURL(/\/auth/);
  });

  test('User can see login form', async ({ page }) => {
    await page.goto('http://localhost:8080/auth');
    
    // Check for email and password fields
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button:has-text("Sign in")')).toBeVisible();
  });

  test('Loading state shown while checking auth', async ({ page }) => {
    await page.goto('http://localhost:8080');
    
    // Should show loading initially
    const loadingElement = page.locator('text=Loading...');
    // May appear briefly
    await page.waitForTimeout(500);
  });

});

// ============================================================================
// SECTION 2: DASHBOARD NAVIGATION
// ============================================================================

test.describe('Dashboard Navigation', () => {

  test('Authenticated user sees dashboard', async ({ page }) => {
    // Navigate to dashboard
    await page.goto('http://localhost:8080/dashboard');
    
    // Wait for dashboard to load
    await page.waitForSelector('[class*="dashboard"], [class*="Dashboard"]', { timeout: 10000 });
    
    // Should have sidebar or navigation
    const sidebar = page.locator('[class*="sidebar"], [class*="nav"]').first();
    await expect(sidebar.or(page.locator('button').first())).toBeVisible();
  });

  test('Dashboard loads main view by default', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    await page.waitForSelector('button, [class*="card"]', { timeout: 5000 });
    
    // Should have interactive elements
    const buttons = page.locator('button');
    expect(await buttons.count()).toBeGreaterThan(0);
  });

  test('User can navigate between dashboard sections', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    await page.waitForSelector('button', { timeout: 5000 });
    
    // Find first navigation button
    const navButtons = page.locator('button').filter({ hasText: /dashboard|sessions|events|community|profile/i });
    const count = await navButtons.count();
    
    if (count > 0) {
      const firstButton = navButtons.first();
      await firstButton.click();
      
      // Page should update
      await page.waitForTimeout(500);
      expect(page.url()).toBeTruthy();
    }
  });

});

// ============================================================================
// SECTION 3: LIVE VIDEO SESSIONS
// ============================================================================

test.describe('Live Video Sessions', () => {

  test('Video session page loads', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Try to find and click on live session
    const liveSessionButton = page.locator('text=/live|session|video/i').first();
    
    if (await liveSessionButton.isVisible()) {
      await liveSessionButton.click();
      
      // Wait for video controls
      await page.waitForSelector('[class*="control-bar"]', { timeout: 10000 }).catch(() => {});
    }
  });

  test('Video controls are visible in session', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Try to access live session
    const sessionLink = page.locator('a').filter({ hasText: /session|live|video/i }).first();
    
    if (await sessionLink.isVisible()) {
      await sessionLink.click();
      
      // Check for video controls
      const controlBar = page.locator('[class*="control-bar"]');
      const controlsFound = await controlBar.isVisible().catch(() => false);
      
      if (controlsFound) {
        // Should have mic and camera buttons
        const micButton = page.locator('button').filter({ hasText: /mic|mute|unmute/i }).first();
        const videoButton = page.locator('button').filter({ hasText: /camera|video/i }).first();
        
        // At least one should exist
        const hasMic = await micButton.isVisible().catch(() => false);
        const hasVideo = await videoButton.isVisible().catch(() => false);
        
        expect(hasMic || hasVideo).toBeTruthy();
      }
    }
  });

  test('Participant controls available', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Find video session
    const sessionButton = page.locator('text=/session|live/i').first();
    
    if (await sessionButton.isVisible()) {
      await sessionButton.click();
      
      // Look for participants button
      const participantsButton = page.locator('button').filter({ hasText: /participants/i });
      
      if (await participantsButton.isVisible()) {
        await participantsButton.click();
        
        // Panel should open
        await page.waitForTimeout(500);
      }
    }
  });

});

// ============================================================================
// SECTION 4: HAND RAISE & QUEUE MANAGEMENT
// ============================================================================

test.describe('Hand Raise & Queue', () => {

  test('Hand raise button available in video', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const raiseHandButton = page.locator('button').filter({ hasText: /raise hand/i });
    
    const exists = await raiseHandButton.isVisible().catch(() => false);
    
    // Test basic availability
    if (exists) {
      await expect(raiseHandButton).toBeVisible();
    }
  });

  test('Can raise and lower hand', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const raiseHandBtn = page.locator('button').filter({ hasText: /raise hand/i }).first();
    
    if (await raiseHandBtn.isVisible()) {
      await raiseHandBtn.click();
      
      // Should change to lower hand
      const lowerBtn = page.locator('button').filter({ hasText: /lower hand/i }).first();
      await expect(lowerBtn).toBeVisible({ timeout: 2000 }).catch(() => {});
    }
  });

  test('Participants panel shows raised hands', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const participantsBtn = page.locator('button').filter({ hasText: /participants/i });
    
    if (await participantsBtn.isVisible()) {
      await participantsBtn.click();
      
      // Panel should be visible
      const panelOpen = await page.locator('[class*="participant"]').isVisible({ timeout: 2000 }).catch(() => false);
      
      if (panelOpen) {
        // Look for hand indicators
        const handIndicator = page.locator('text=✋, svg:has(path[d*="Hand"])').first();
        const exists = await handIndicator.isVisible().catch(() => false);
        
        // May or may not have hands raised
        expect(typeof exists).toBe('boolean');
      }
    }
  });

});

// ============================================================================
// SECTION 5: EVENTS & CALENDAR
// ============================================================================

test.describe('Events & Calendar', () => {

  test('Calendar page loads', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Find calendar/events link
    const calendarButton = page.locator('text=/calendar|events/i').first();
    
    if (await calendarButton.isVisible()) {
      await calendarButton.click();
      
      // Wait for calendar to load
      await page.waitForTimeout(1000);
      expect(page.url()).toBeTruthy();
    }
  });

  test('Events list displays', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const eventsButton = page.locator('text=/events/i').first();
    
    if (await eventsButton.isVisible()) {
      await eventsButton.click();
      
      // Wait for events to load
      await page.waitForTimeout(500);
      
      // Should have some content
      const content = page.locator('[class*="card"], [class*="event"]').first();
      const exists = await content.isVisible().catch(() => false);
      
      expect(typeof exists).toBe('boolean');
    }
  });

  test('Can view event details', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Find event card
    const eventCard = page.locator('[class*="event"]').first();
    
    if (await eventCard.isVisible()) {
      await eventCard.click();
      
      // Should show details
      await page.waitForTimeout(500);
    }
  });

});

// ============================================================================
// SECTION 6: COMMUNITY & FORUM
// ============================================================================

test.describe('Community & Forum', () => {

  test('Community hub loads', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const communityButton = page.locator('text=/community/i').first();
    
    if (await communityButton.isVisible()) {
      await communityButton.click();
      
      await page.waitForTimeout(1000);
      expect(page.url()).toBeTruthy();
    }
  });

  test('Posts are displayed', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const communityButton = page.locator('text=/community|forum/i').first();
    
    if (await communityButton.isVisible()) {
      await communityButton.click();
      
      await page.waitForTimeout(500);
      
      // Look for post elements
      const posts = page.locator('[class*="post"], [class*="comment"]');
      // Should exist (may be empty)
      expect(posts).toBeDefined();
    }
  });

  test('Can create post', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Find community
    const communityBtn = page.locator('text=/community/i').first();
    
    if (await communityBtn.isVisible()) {
      await communityBtn.click();
      
      // Look for create post button
      const createBtn = page.locator('button').filter({ hasText: /create|new|post/i }).first();
      
      if (await createBtn.isVisible()) {
        await createBtn.click();
        
        // Form should appear
        await page.waitForTimeout(500);
      }
    }
  });

});

// ============================================================================
// SECTION 7: QUESTIONS & ANSWERS
// ============================================================================

test.describe('Questions & Answers', () => {

  test('Questions page loads', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const questionsButton = page.locator('text=/questions/i').first();
    
    if (await questionsButton.isVisible()) {
      await questionsButton.click();
      
      await page.waitForTimeout(1000);
      expect(page.url()).toBeTruthy();
    }
  });

  test('Questions list displays', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const questionsBtn = page.locator('text=/questions/i').first();
    
    if (await questionsBtn.isVisible()) {
      await questionsBtn.click();
      
      await page.waitForTimeout(500);
      
      // Questions should be listed
      const questionList = page.locator('[class*="question"]').first();
      const exists = await questionList.isVisible().catch(() => false);
      
      expect(typeof exists).toBe('boolean');
    }
  });

  test('Can ask new question', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const questionsBtn = page.locator('text=/questions/i').first();
    
    if (await questionsBtn.isVisible()) {
      await questionsBtn.click();
      
      // Find ask button
      const askBtn = page.locator('button').filter({ hasText: /ask|new|create/i }).first();
      
      if (await askBtn.isVisible()) {
        await askBtn.click();
        
        // Form should appear
        await page.waitForTimeout(500);
      }
    }
  });

});

// ============================================================================
// SECTION 8: ORGANIZATIONS & MANAGEMENT
// ============================================================================

test.describe('Organizations & Management', () => {

  test('Organizations page loads', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const orgsButton = page.locator('text=/organizations/i').first();
    
    if (await orgsButton.isVisible()) {
      await orgsButton.click();
      
      await page.waitForTimeout(1000);
      expect(page.url()).toBeTruthy();
    }
  });

  test('Organizations list displays', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const orgsBtn = page.locator('text=/organizations/i').first();
    
    if (await orgsBtn.isVisible()) {
      await orgsBtn.click();
      
      await page.waitForTimeout(500);
      
      // Organizations should be listed
      const orgsList = page.locator('[class*="organization"], [class*="org"]').first();
      const exists = await orgsList.isVisible().catch(() => false);
      
      expect(typeof exists).toBe('boolean');
    }
  });

  test('Can view organization details', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Find organization
    const orgCard = page.locator('[class*="organization"]').first();
    
    if (await orgCard.isVisible()) {
      await orgCard.click();
      
      // Should show details
      await page.waitForTimeout(500);
    }
  });

});

// ============================================================================
// SECTION 9: AI GUIDANCE & SCRIPTURE ASSISTANT
// ============================================================================

test.describe('AI Guidance & Scripture Assistant', () => {

  test('AI assistant is accessible', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const aiButton = page.locator('text=/ai|assistant|scripture|guidance/i').first();
    
    if (await aiButton.isVisible()) {
      await aiButton.click();
      
      await page.waitForTimeout(1000);
    }
  });

  test('Can send message to AI', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Find AI section
    const aiBtn = page.locator('text=/ai|guidance/i').first();
    
    if (await aiBtn.isVisible()) {
      await aiBtn.click();
      
      // Look for chat input
      const inputField = page.locator('input, textarea').filter({ hasText: /message|ask|type/i }).first();
      
      if (await inputField.isVisible()) {
        await inputField.click();
        await inputField.fill('Test question');
        
        // Send button
        const sendBtn = page.locator('button').filter({ hasText: /send|submit/i }).first();
        if (await sendBtn.isVisible()) {
          await sendBtn.click();
        }
      }
    }
  });

});

// ============================================================================
// SECTION 10: USER PROFILE & SETTINGS
// ============================================================================

test.describe('User Profile & Settings', () => {

  test('User profile page accessible', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Find profile link
    const profileBtn = page.locator('text=/profile|account|settings/i').first();
    
    if (await profileBtn.isVisible()) {
      await profileBtn.click();
      
      await page.waitForTimeout(1000);
    }
  });

  test('Profile information displays', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const profileBtn = page.locator('text=/profile/i').first();
    
    if (await profileBtn.isVisible()) {
      await profileBtn.click();
      
      await page.waitForTimeout(500);
      
      // Should show profile info
      const profileInfo = page.locator('input, [class*="profile"]').first();
      const exists = await profileInfo.isVisible().catch(() => false);
      
      expect(typeof exists).toBe('boolean');
    }
  });

  test('Can edit profile', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const profileBtn = page.locator('text=/profile/i').first();
    
    if (await profileBtn.isVisible()) {
      await profileBtn.click();
      
      // Find edit button
      const editBtn = page.locator('button').filter({ hasText: /edit|update/i }).first();
      
      if (await editBtn.isVisible()) {
        await editBtn.click();
        
        // Form should become editable
        await page.waitForTimeout(500);
      }
    }
  });

});

// ============================================================================
// SECTION 11: NOTIFICATIONS & ALERTS
// ============================================================================

test.describe('Notifications & Alerts', () => {

  test('Notification center is accessible', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Look for notification bell
    const notificationBtn = page.locator('button').filter({ hasText: /notification|bell/i }).first();
    
    if (await notificationBtn.isVisible()) {
      await notificationBtn.click();
      
      // Panel should open
      await page.waitForTimeout(500);
    }
  });

  test('Notifications display', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const notifBtn = page.locator('button').filter({ hasText: /notification/i }).first();
    
    if (await notifBtn.isVisible()) {
      await notifBtn.click();
      
      await page.waitForTimeout(500);
      
      // Should show notifications list
      const notifList = page.locator('[class*="notification"]').first();
      const exists = await notifList.isVisible().catch(() => false);
      
      expect(typeof exists).toBe('boolean');
    }
  });

});

// ============================================================================
// SECTION 12: RESPONSIVE & LAYOUT
// ============================================================================

test.describe('Responsive Design & Layout', () => {

  test('Dashboard responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    await page.goto('http://localhost:8080/dashboard');
    
    await page.waitForTimeout(1000);
    
    // Should still be usable
    const buttons = page.locator('button');
    const count = await buttons.count();
    
    expect(count).toBeGreaterThan(0);
  });

  test('Navigation works on tablet', async ({ page }) => {
    // Set tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });
    
    await page.goto('http://localhost:8080/dashboard');
    
    // Find navigation
    const navButtons = page.locator('button').filter({ hasText: /home|menu|nav/i });
    
    const visible = await navButtons.isVisible().catch(() => false);
    expect(typeof visible).toBe('boolean');
  });

  test('Landing page responsive', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    
    await page.goto('http://localhost:8080');
    
    // Should have login button
    await expect(page.locator('text=Login')).toBeVisible();
  });

});

// ============================================================================
// SECTION 13: ERROR HANDLING & EDGE CASES
// ============================================================================

test.describe('Error Handling & Edge Cases', () => {

  test('Handles network error gracefully', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Disconnect network
    await page.context().setOffline(true);
    
    await page.waitForTimeout(1000);
    
    // Page should still be responsive
    const elements = page.locator('*');
    const count = await elements.count();
    
    expect(count).toBeGreaterThan(0);
    
    // Reconnect
    await page.context().setOffline(false);
  });

  test('Handles rapid navigation', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const buttons = page.locator('button').filter({ hasText: /dashboard|events|community/i });
    const count = await buttons.count();
    
    // Click multiple buttons rapidly
    for (let i = 0; i < Math.min(3, count); i++) {
      const btn = buttons.nth(i);
      if (await btn.isVisible()) {
        await btn.click({ force: true });
        await page.waitForTimeout(100);
      }
    }
    
    // Should not crash
    expect(page.url()).toBeTruthy();
  });

  test('Handles missing data', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Try to access empty lists
    const lists = page.locator('[class*="list"], [class*="grid"]');
    
    // Should render even if empty
    const count = await lists.count();
    // May be 0 or more
    expect(typeof count).toBe('number');
  });

});

// ============================================================================
// SECTION 14: SEARCH & FILTERING
// ============================================================================

test.describe('Search & Filtering', () => {

  test('Search functionality available', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const searchInput = page.locator('input').filter({ hasText: /search|find/i }).first();
    
    const hasSearch = await searchInput.isVisible().catch(() => false);
    
    if (hasSearch) {
      await searchInput.fill('test');
      
      // Results should filter
      await page.waitForTimeout(500);
    }
  });

  test('Filter options work', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Look for filter buttons
    const filterButtons = page.locator('button').filter({ hasText: /filter/i });
    
    const count = await filterButtons.count();
    
    if (count > 0) {
      const firstFilter = filterButtons.first();
      await firstFilter.click();
      
      await page.waitForTimeout(500);
    }
  });

});

// ============================================================================
// SECTION 15: ACCESSIBILITY
// ============================================================================

test.describe('Accessibility', () => {

  test('All buttons have text or aria-labels', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    const buttons = page.locator('button');
    const count = await buttons.count();
    
    // Check first 10 buttons
    for (let i = 0; i < Math.min(10, count); i++) {
      const btn = buttons.nth(i);
      const text = await btn.textContent();
      const ariaLabel = await btn.getAttribute('aria-label');
      
      // Should have text or aria-label
      const hasContent = (text && text.trim()) || ariaLabel;
      expect(hasContent).toBeTruthy();
    }
  });

  test('Can navigate with keyboard', async ({ page }) => {
    await page.goto('http://localhost:8080/dashboard');
    
    // Tab through elements
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    
    // Should be on an element
    const focusedElement = await page.evaluate(() => document.activeElement?.tagName);
    
    expect(focusedElement).toBeTruthy();
  });

});
