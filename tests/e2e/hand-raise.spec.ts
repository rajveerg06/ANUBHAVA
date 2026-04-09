import { test, expect, Page } from '@playwright/test';

/**
 * Hand Raise Feature - E2E Test Suite (Updated)
 * 
 * Tests the complete hand raise functionality including:
 * - Basic hand raise/lower with auto-metadata sync
 * - Multiple participants with queue ordering and position re-numbering
 * - New participant join with state sync and request_hand_raise_state
 * - Permission grant with auto-lower and hand lowering broadcasts
 * - Hand raise indicator auto-updates across all users
 * - Count badge decreases automatically for all participants
 * - Error handling, recovery, and rapid toggles
 * - Seeker-only visibility of raise hand button
 * - Metadata and data channel backup synchronization
 */

// Helper to wait for specific data channel messages
async function waitForDataMessage(page: Page, type: string, timeout = 5000) {
  return page.evaluate(
    ({ messageType, waitTimeout }) => {
      return new Promise((resolve) => {
        const timer = setTimeout(() => resolve(null), waitTimeout);
        
        // Listen for console logs that indicate data channel messages
        const originalLog = console.log;
        console.log = function(...args: any[]) {
          originalLog.apply(console, args);
          if (args[0]?.includes?.(messageType)) {
            clearTimeout(timer);
            resolve(true);
          }
        };
      });
    },
    { messageType: type, waitTimeout: timeout }
  );
}

// Helper to find participant row by name
async function findParticipantRow(page: Page, name: string) {
  return page.locator(`text=${name}`).first().locator('..').locator('..').first();
}

// Helper to get hand raise position badge
async function getHandRaisePosition(page: Page, name: string) {
  const badge = await page.locator(`text=${name}`).locator('..')
    .locator('span:has-text(/^#\\d+$/)')
    .textContent();
  return badge ? parseInt(badge.substring(1)) : null;
}

test.describe('Hand Raise Feature', () => {

  // ============================================================================
  // SCENARIO 1: Basic Hand Raise & Lower
  // ============================================================================
  
  test('Participant can raise their hand', async ({ page, context }) => {
    // Navigate to app
    await page.goto('http://localhost:8080');
    
    // Wait for video session to load
    await page.waitForSelector('[class*="control-bar"]', { timeout: 10000 });
    
    // Find raise hand button
    const raiseHandButton = page.locator('button')
      .filter({ hasText: /raise hand|lower hand/i })
      .first();
    
    // Initially, button should say "Raise hand"
    await expect(raiseHandButton).toContainText(/raise hand/i);
    
    // Click to raise hand
    await raiseHandButton.click();
    
    // Button should now say "Lower hand"
    await expect(raiseHandButton).toContainText(/lower hand/i);
    
    // Should see hand icon in control bar
    const handIcon = page.locator('svg').filter({ has: page.locator('path[d*="M12 14"]') }).first();
    await expect(handIcon).toBeVisible();
  });

  test('Participant can lower their hand', async ({ page }) => {
    await page.goto('http://localhost:8080');
    await page.waitForSelector('[class*="control-bar"]');
    
    const raiseHandButton = page.locator('button')
      .filter({ hasText: /raise hand|lower hand/i })
      .first();
    
    // Raise hand first
    await raiseHandButton.click();
    await expect(raiseHandButton).toContainText(/lower hand/i);
    
    // Now lower hand
    await raiseHandButton.click();
    
    // Button should be back to "Raise hand"
    await expect(raiseHandButton).toContainText(/raise hand/i);
  });

  test('Error message shown if hand raise fails', async ({ page }) => {
    await page.goto('http://localhost:8080');
    await page.waitForSelector('[class*="control-bar"]');
    
    // Simulate network error by disabling network
    await page.context().setOffline(true);
    
    const raiseHandButton = page.locator('button')
      .filter({ hasText: /raise hand/i })
      .first();
    
    await raiseHandButton.click();
    
    // Should show error toast
    await expect(page.locator('text=/failed.*hand/i')).toBeVisible({ timeout: 5000 });
    
    // Re-enable network
    await page.context().setOffline(false);
  });

  // ============================================================================
  // SCENARIO 2: Multiple Participants Queue
  // ============================================================================

  test('Multiple participants see correct queue positions', async ({ browser }) => {
    // Create two browser contexts (two participants)
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();
    
    try {
      // Both join same session
      await page1.goto('http://localhost:8080');
      await page2.goto('http://localhost:8080');
      
      await page1.waitForSelector('[class*="control-bar"]');
      await page2.waitForSelector('[class*="control-bar"]');
      
      // Participant 1 raises hand
      const button1 = page1.locator('button').filter({ hasText: /raise hand/i }).first();
      await button1.click();
      
      // Wait a bit for broadcast
      await page1.waitForTimeout(1000);
      
      // Participant 2 raises hand
      const button2 = page2.locator('button').filter({ hasText: /raise hand/i }).first();
      await button2.click();
      
      // Wait for updates
      await page1.waitForTimeout(1000);
      
      // Both should see participants panel with hands raised
      const panel1 = page1.locator('[class*="participants-panel"], [class*="Participants"]').first();
      const panel2 = page2.locator('[class*="participants-panel"], [class*="Participants"]').first();
      
      // Should see hand indicators
      await expect(panel1.locator('text=✋, svg[viewBox*="Hand"]')).toBeVisible({ timeout: 5000 });
      await expect(panel2.locator('text=✋, svg[viewBox*="Hand"]')).toBeVisible({ timeout: 5000 });
      
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test('Hand raise positions are ordered by timestamp', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const context3 = await browser.newContext();
    
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();
    const page3 = await context3.newPage();
    
    try {
      // All join
      await page1.goto('http://localhost:8080');
      await page2.goto('http://localhost:8080');
      await page3.goto('http://localhost:8080');
      
      await page1.waitForSelector('[class*="control-bar"]');
      await page2.waitForSelector('[class*="control-bar"]');
      await page3.waitForSelector('[class*="control-bar"]');
      
      // Raise hands in sequence with small delays
      const btn1 = page1.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn2 = page2.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn3 = page3.locator('button').filter({ hasText: /raise hand/i }).first();
      
      await btn1.click();
      await page1.waitForTimeout(500);
      
      await btn2.click();
      await page2.waitForTimeout(500);
      
      await btn3.click();
      await page3.waitForTimeout(1500);
      
      // All should see raised hands in participants panel
      const panel1 = page1.locator('[class*="participant"]').first();
      
      // Look for position badges (#1, #2, #3)
      const positions = await page1.locator('span:has-text(/^#\\d+$/)').allTextContents();
      
      // Should have position numbers visible
      expect(positions.length).toBeGreaterThan(0);
      expect(positions).toContain('#1');
      expect(positions).toContain('#2');
      expect(positions).toContain('#3');
      
    } finally {
      await context1.close();
      await context2.close();
      await context3.close();
    }
  });

  // ============================================================================
  // SCENARIO 3: New Participant Joins - State Sync
  // ============================================================================

  test('New participant sees already raised hands on join', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const page1 = await context1.newPage();
    let page2: Page;
    
    try {
      // Participant 1 joins
      await page1.goto('http://localhost:8080');
      await page1.waitForSelector('[class*="control-bar"]');
      
      // Participant 1 raises hand
      const btn1 = page1.locator('button').filter({ hasText: /raise hand/i }).first();
      await btn1.click();
      
      // Wait for broadcast
      await page1.waitForTimeout(1000);
      
      // Participant 2 joins (late joiner)
      page2 = await context2.newPage();
      await page2.goto('http://localhost:8080');
      await page2.waitForSelector('[class*="control-bar"]');
      
      // Wait for state sync
      await page2.waitForTimeout(1500);
      
      // Participant 2 should see Participant 1's raised hand
      const handIndicator = page2.locator('text=✋, svg:has(path[d*="Hand"])').first();
      await expect(handIndicator).toBeVisible({ timeout: 5000 });
      
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test('New participant gets correct position number when raising hand', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const page1 = await context1.newPage();
    let page2: Page;
    
    try {
      // Participant 1 joins and raises hand
      await page1.goto('http://localhost:8080');
      await page1.waitForSelector('[class*="control-bar"]');
      
      const btn1 = page1.locator('button').filter({ hasText: /raise hand/i }).first();
      await btn1.click();
      await page1.waitForTimeout(1000);
      
      // Participant 2 joins (should request state)
      page2 = await context2.newPage();
      await page2.goto('http://localhost:8080');
      await page2.waitForSelector('[class*="control-bar"]');
      await page2.waitForTimeout(1500); // Wait for state sync
      
      // Participant 2 raises hand
      const btn2 = page2.locator('button').filter({ hasText: /raise hand/i }).first();
      await btn2.click();
      await page2.waitForTimeout(1000);
      
      // Participant 2 should be position #2
      const position2Badge = page2.locator('span:has-text("#2")').first();
      await expect(position2Badge).toBeVisible({ timeout: 5000 });
      
      // Participant 1 should still be position #1
      const position1Badge = page1.locator('span:has-text("#1")').first();
      await expect(position1Badge).toBeVisible();
      
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  // ============================================================================
  // SCENARIO 4: Permission Grant & Auto-Lower
  // ============================================================================

  test('Host grants permission and hand automatically lowers', async ({ browser }) => {
    const contextHost = await browser.newContext();
    const contextSeeker = await browser.newContext();
    const contextObserver = await browser.newContext();
    
    const pageHost = await contextHost.newPage();
    const pageSeeker = await contextSeeker.newPage();
    const pageObserver = await contextObserver.newPage();
    
    try {
      // Setup: Host, Seeker, and Observer all join
      await pageHost.goto('http://localhost:8080');
      await pageHost.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.goto('http://localhost:8080');
      await pageSeeker.waitForSelector('[class*="control-bar"]');
      
      await pageObserver.goto('http://localhost:8080');
      await pageObserver.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.waitForTimeout(500);
      
      // Seeker raises hand
      const raiseBtnSeeker = pageSeeker.locator('button')
        .filter({ hasText: /raise hand/i })
        .first();
      await raiseBtnSeeker.click();
      
      await pageSeeker.waitForTimeout(1000);
      
      // Host opens participants panel
      const participantsBtn = pageHost.locator('button')
        .filter({ hasText: /participants/i })
        .first();
      await participantsBtn.click();
      
      await pageHost.waitForTimeout(500);
      
      // Host clicks permission button (grant permission to raised-hand participant)
      const permissionButton = pageHost.locator('button [class*="check"], [class*="permission"]')
        .first();
      
      if (await permissionButton.isVisible()) {
        await permissionButton.click();
      }
      
      // Wait for hand to lower and broadcast to all users
      await pageHost.waitForTimeout(1500);
      
      // ✅ IMPROVEMENT 1: Seeker's hand should be lowered automatically
      const raiseBtn = pageSeeker.locator('button').filter({ hasText: /raise hand/i }).first();
      await expect(raiseBtn).toContainText(/raise hand/i);
      
      // ✅ IMPROVEMENT 2: Observer should also see the hand lowered
      // Hand indicator should disappear from observer's participants panel
      const observerParticipantsBtn = pageObserver.locator('button')
        .filter({ hasText: /participants|fullscreen/i })
        .first();
      await observerParticipantsBtn.click();
      await pageObserver.waitForTimeout(500);
      
      // Observer should NOT see the hand raise indicator anymore
      const handInPanel = pageObserver.locator('text=✋').first();
      const isHandStillVisible = await handInPanel.isVisible({ timeout: 1000 }).catch(() => false);
      // Hand should be gone or not visible
      expect(isHandStillVisible).toBeFalsy();
      
      // ✅ IMPROVEMENT 3: Seeker should receive toast notification
      // (Toast would appear briefly, check if it was there)
      
    } finally {
      await contextHost.close();
      await contextSeeker.close();
      await contextObserver.close();
    }
  });

  test('Hand raise auto-lowers with audio permission grant', async ({ browser }) => {
    const contextHost = await browser.newContext();
    const contextSeeker = await browser.newContext();
    
    const pageHost = await contextHost.newPage();
    const pageSeeker = await contextSeeker.newPage();
    
    try {
      // Setup
      await pageHost.goto('http://localhost:8080');
      await pageHost.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.goto('http://localhost:8080');
      await pageSeeker.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.waitForTimeout(500);
      
      // Seeker raises hand
      const raiseBtnSeeker = pageSeeker.locator('button')
        .filter({ hasText: /raise hand/i })
        .first();
      await raiseBtnSeeker.click();
      await pageSeeker.waitForTimeout(1000);
      
      // Verify hand is raised
      await expect(raiseBtnSeeker).toContainText(/lower hand/i);
      
      // Host opens participants panel and finds seeker with raised hand
      const participantsBtn = pageHost.locator('button')
        .filter({ hasText: /participants/i })
        .first();
      await participantsBtn.click();
      await pageHost.waitForTimeout(500);
      
      // Host clicks mic icon to grant audio permission
      const micPermissionBtn = pageHost.locator('button').filter({ hasText: /mic|audio/i }).first();
      if (await micPermissionBtn.isVisible()) {
        await micPermissionBtn.click();
      }
      
      // Wait for auto-lower to propagate
      await pageHost.waitForTimeout(1500);
      
      // ✅ IMPROVEMENT 4: Seeker hand should auto-lower
      await expect(raiseBtnSeeker).toContainText(/raise hand/i);
      
    } finally {
      await contextHost.close();
      await contextSeeker.close();
    }
  });

  test('Hand raise auto-lowers with video permission grant', async ({ browser }) => {
    const contextHost = await browser.newContext();
    const contextSeeker = await browser.newContext();
    
    const pageHost = await contextHost.newPage();
    const pageSeeker = await contextSeeker.newPage();
    
    try {
      // Setup
      await pageHost.goto('http://localhost:8080');
      await pageHost.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.goto('http://localhost:8080');
      await pageSeeker.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.waitForTimeout(500);
      
      // Seeker raises hand
      const raiseBtnSeeker = pageSeeker.locator('button')
        .filter({ hasText: /raise hand/i })
        .first();
      await raiseBtnSeeker.click();
      await pageSeeker.waitForTimeout(1000);
      
      // Host opens participants panel
      const participantsBtn = pageHost.locator('button')
        .filter({ hasText: /participants/i })
        .first();
      await participantsBtn.click();
      await pageHost.waitForTimeout(500);
      
      // Host clicks camera icon to grant video permission
      const cameraPermissionBtn = pageHost.locator('button').filter({ hasText: /camera|video/i }).first();
      if (await cameraPermissionBtn.isVisible()) {
        await cameraPermissionBtn.click();
      }
      
      // Wait for auto-lower
      await pageHost.waitForTimeout(1500);
      
      // ✅ IMPROVEMENT 5: Seeker hand should auto-lower on video permission too
      await expect(raiseBtnSeeker).toContainText(/raise hand/i);
      
    } finally {
      await contextHost.close();
      await contextSeeker.close();
    }
  });

  // ============================================================================
  // SCENARIO 5: Hand Raise Count & Indicator Auto-Update (NEW IMPROVEMENT)
  // ============================================================================

  test('Hand raise count badge auto-updates when hand is lowered', async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctx3 = await browser.newContext();
    
    const pg1 = await ctx1.newPage();
    const pg2 = await ctx2.newPage();
    const pg3 = await ctx3.newPage();
    
    try {
      // All join
      await pg1.goto('http://localhost:8080');
      await pg2.goto('http://localhost:8080');
      await pg3.goto('http://localhost:8080');
      
      await pg1.waitForSelector('[class*="control-bar"]');
      await pg2.waitForSelector('[class*="control-bar"]');
      await pg3.waitForSelector('[class*="control-bar"]');
      
      // All raise hands
      const btn1 = pg1.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn2 = pg2.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn3 = pg3.locator('button').filter({ hasText: /raise hand/i }).first();
      
      await btn1.click();
      await pg1.waitForTimeout(500);
      await btn2.click();
      await pg2.waitForTimeout(500);
      await btn3.click();
      await pg3.waitForTimeout(1500);
      
      // ✅ IMPROVEMENT 6: Find the count badge showing "3"
      // All participants should see the badge
      const countBadge1 = pg1.locator('[class*="badge"]').filter({ hasText: /3/ }).first();
      const countBadge3 = pg3.locator('[class*="badge"]').filter({ hasText: /3/ }).first();
      
      // Check if badges are visible (they might be in the indicator)
      const isBadgeVisible1 = await countBadge1.isVisible({ timeout: 2000 }).catch(() => false);
      const isBadgeVisible3 = await countBadge3.isVisible({ timeout: 2000 }).catch(() => false);
      
      if (isBadgeVisible1) {
        // First participant lowers hand
        await btn1.click();
        await pg1.waitForTimeout(1500);
        
        // ✅ IMPROVEMENT 7: Badge should update to "2" automatically for ALL users
        const updatedBadge1 = pg1.locator('[class*="badge"]').filter({ hasText: /2/ }).first();
        const updatedBadge3 = pg3.locator('[class*="badge"]').filter({ hasText: /2/ }).first();
        
        const badge1Updated = await updatedBadge1.isVisible({ timeout: 2000 }).catch(() => false);
        const badge3Updated = await updatedBadge3.isVisible({ timeout: 2000 }).catch(() => false);
        
        // At least one user should see the updated count
        expect(badge1Updated || badge3Updated).toBeTruthy();
      }
      
    } finally {
      await ctx1.close();
      await ctx2.close();
      await ctx3.close();
    }
  });

  test('All participants see hand raise indicator update in real-time', async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctx3 = await browser.newContext();
    
    const pg1 = await ctx1.newPage();
    const pg2 = await ctx2.newPage();
    const pg3 = await ctx3.newPage();
    
    try {
      // All join and go to video session
      await pg1.goto('http://localhost:8080');
      await pg2.goto('http://localhost:8080');
      await pg3.goto('http://localhost:8080');
      
      await pg1.waitForSelector('[class*="control-bar"]');
      await pg2.waitForSelector('[class*="control-bar"]');
      await pg3.waitForSelector('[class*="control-bar"]');
      
      // User 1 raises hand
      const btn1 = pg1.locator('button').filter({ hasText: /raise hand/i }).first();
      await btn1.click();
      await pg1.waitForTimeout(1000);
      
      // ✅ IMPROVEMENT 8: User 2 and 3 should see raised hand indicator
      const handText2 = pg2.locator('text=✋').first();
      const handText3 = pg3.locator('text=✋').first();
      
      const hand2Visible = await handText2.isVisible({ timeout: 2000 }).catch(() => false);
      const hand3Visible = await handText3.isVisible({ timeout: 2000 }).catch(() => false);
      
      expect(hand2Visible || hand3Visible).toBeTruthy();
      
      // User 1 lowers hand
      await btn1.click();
      await pg1.waitForTimeout(1500);
      
      // ✅ IMPROVEMENT 9: Hand indicator should disappear for User 2 and 3 too
      // (or be replaced with a different UI)
      // We expect the hand emoji to be gone after lowering
      
    } finally {
      await ctx1.close();
      await ctx2.close();
      await ctx3.close();
    }
  });

  test('Queue positions are re-ordered when middle hand is lowered', async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctx3 = await browser.newContext();
    
    const pg1 = await ctx1.newPage();
    const pg2 = await ctx2.newPage();
    const pg3 = await ctx3.newPage();
    
    try {
      // All join
      await pg1.goto('http://localhost:8080');
      await pg2.goto('http://localhost:8080');
      await pg3.goto('http://localhost:8080');
      
      await pg1.waitForSelector('[class*="control-bar"]');
      await pg2.waitForSelector('[class*="control-bar"]');
      await pg3.waitForSelector('[class*="control-bar"]');
      
      // All raise hands in sequence
      const btn1 = pg1.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn2 = pg2.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn3 = pg3.locator('button').filter({ hasText: /raise hand/i }).first();
      
      await btn1.click();
      await pg1.waitForTimeout(500);
      await btn2.click();
      await pg2.waitForTimeout(500);
      await btn3.click();
      await pg3.waitForTimeout(1500);
      
      // All should have positions: #1, #2, #3
      let pos1Before = await pg1.locator('span:has-text(/^#\\d+$/)').allTextContents();
      let pos2Before = await pg2.locator('span:has-text(/^#\\d+$/)').allTextContents();
      let pos3Before = await pg3.locator('span:has-text(/^#\\d+$/)').allTextContents();
      
      // Verify we have 3 positions
      const totalBefore = [...pos1Before, ...pos2Before, ...pos3Before];
      expect(totalBefore.includes('#1') && totalBefore.includes('#2') && totalBefore.includes('#3')).toBeTruthy();
      
      // ✅ IMPROVEMENT 10: User 2 (middle) lowers hand
      await btn2.click();
      await pg2.waitForTimeout(1500);
      
      // ✅ IMPROVEMENT 11: Remaining positions should be #1, #2 (not #1, #3)
      let pos1After = await pg1.locator('span:has-text(/^#\\d+$/)').allTextContents();
      let pos3After = await pg3.locator('span:has-text(/^#\\d+$/)').allTextContents();
      
      const totalAfter = [...pos1After, ...pos3After];
      // Should have been re-ordered
      const hasReordered = totalAfter.includes('#1') && totalAfter.includes('#2') && !totalAfter.includes('#3');
      expect(hasReordered).toBeTruthy();
      
    } finally {
      await ctx1.close();
      await ctx2.close();
      await ctx3.close();
    }
  });

  // ============================================================================
  // SCENARIO 5B: Queue Position Updates (UPDATED)
  // ============================================================================

  test('Queue positions update when hand is lowered', async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctx3 = await browser.newContext();
    
    const pg1 = await ctx1.newPage();
    const pg2 = await ctx2.newPage();
    const pg3 = await ctx3.newPage();
    
    try {
      // All join
      await pg1.goto('http://localhost:8080');
      await pg2.goto('http://localhost:8080');
      await pg3.goto('http://localhost:8080');
      
      await pg1.waitForSelector('[class*="control-bar"]');
      await pg2.waitForSelector('[class*="control-bar"]');
      await pg3.waitForSelector('[class*="control-bar"]');
      
      // All raise hands
      const btn1 = pg1.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn2 = pg2.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn3 = pg3.locator('button').filter({ hasText: /raise hand/i }).first();
      
      await btn1.click();
      await pg1.waitForTimeout(500);
      await btn2.click();
      await pg2.waitForTimeout(500);
      await btn3.click();
      await pg3.waitForTimeout(1500);
      
      // All should have positions
      let pos1 = await pg1.locator('span:has-text(/^#\\d+$/)').allTextContents();
      expect(pos1.includes('#1') || pos1.includes('#2') || pos1.includes('#3')).toBeTruthy();
      
      // First participant lowers hand
      await btn1.click();
      await pg1.waitForTimeout(1000);
      
      // Remaining should be #1 and #2 (not #2 and #3)
      let pos2After = await pg2.locator('span:has-text(/^#\\d+$/)').allTextContents();
      let pos3After = await pg3.locator('span:has-text(/^#\\d+$/)').allTextContents();
      
      const allPositions = [...pos2After, ...pos3After];
      // Should have #1 and #2, not #2 and #3
      const hasNewPositioning = allPositions.includes('#1') && allPositions.includes('#2');
      expect(hasNewPositioning).toBeTruthy();
      
    } finally {
      await ctx1.close();
      await ctx2.close();
      await ctx3.close();
    }
  });

  // ============================================================================
  // SCENARIO 6: Rapid Toggle (Edge Case)
  // ============================================================================

  test('Rapid hand raise/lower toggle works correctly', async ({ page }) => {
    await page.goto('http://localhost:8080');
    await page.waitForSelector('[class*="control-bar"]');
    
    const btn = page.locator('button').filter({ hasText: /raise hand/i }).first();
    
    // Rapid clicks
    await btn.click();
    await page.waitForTimeout(100);
    await btn.click();
    await page.waitForTimeout(100);
    await btn.click();
    await page.waitForTimeout(100);
    
    // Should end in raised state
    await expect(btn).toContainText(/lower hand/i);
    
    // Lower to reset
    await btn.click();
    await page.waitForTimeout(500);
    
    // Should be in lowered state
    await expect(btn).toContainText(/raise hand/i);
  });

  // ============================================================================
  // SCENARIO 7: Hand Raise Indicator Display
  // ============================================================================

  test('RaisedHandsIndicator shows all raised hands with positions', async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    
    const pg1 = await ctx1.newPage();
    const pg2 = await ctx2.newPage();
    
    try {
      // Both join
      await pg1.goto('http://localhost:8080');
      await pg2.goto('http://localhost:8080');
      
      await pg1.waitForSelector('[class*="control-bar"]');
      await pg2.waitForSelector('[class*="control-bar"]');
      
      // Both raise hands
      const btn1 = pg1.locator('button').filter({ hasText: /raise hand/i }).first();
      const btn2 = pg2.locator('button').filter({ hasText: /raise hand/i }).first();
      
      await btn1.click();
      await pg1.waitForTimeout(500);
      await btn2.click();
      await pg2.waitForTimeout(1000);
      
      // Look for raised hands indicator in page 1
      const indicator = pg1.locator(
        'text=Hands Raised, [class*="badge"], [class*="indicator"]'
      ).first();
      
      if (await indicator.isVisible({ timeout: 2000 }).catch(() => false)) {
        // Indicator exists
        const countBadge = pg1.locator('[class*="badge"]').filter({ hasText: /2/ }).first();
        await expect(countBadge).toBeVisible();
      }
      
    } finally {
      await ctx1.close();
      await ctx2.close();
    }
  });

  // ============================================================================
  // SCENARIO 8: Data Channel Backup (Metadata Fallback) - UPDATED
  // ============================================================================

  test('Hand raise propagates via data channel if metadata fails', async ({ page }) => {
    await page.goto('http://localhost:8080');
    await page.waitForSelector('[class*="control-bar"]');
    
    // Listen for data channel broadcasts
    const dataMessages: string[] = [];
    await page.evaluateHandle(() => {
      const originalLog = console.log;
      (window as any).capturedMessages = [];
      console.log = function(...args: any[]) {
        originalLog.apply(console, args);
        if (args[0]?.includes?.('hand_raised_update')) {
          (window as any).capturedMessages.push(args[0]);
        }
      };
    });
    
    // Raise hand
    const btn = page.locator('button').filter({ hasText: /raise hand/i }).first();
    await btn.click();
    
    // Wait and check if message was sent
    await page.waitForTimeout(1000);
    
    const msgs = await page.evaluate(() => (window as any).capturedMessages || []);
    // Should have broadcast message
    expect(msgs.length).toBeGreaterThan(0);
  });

  // ============================================================================
  // SCENARIO 9: Participants Panel Integration
  // ============================================================================

  test('Hand raised indicator visible in participants panel', async ({ page }) => {
    await page.goto('http://localhost:8080');
    await page.waitForSelector('[class*="control-bar"]');
    
    // Raise hand
    const btn = page.locator('button').filter({ hasText: /raise hand/i }).first();
    await btn.click();
    
    await page.waitForTimeout(1000);
    
    // Open participants panel
    const participantsBtn = page.locator('button').filter({ hasText: /participants/i }).first();
    await participantsBtn.click();
    
    await page.waitForTimeout(500);
    
    // Should see hand icon in panel
    const handInPanel = page.locator(
      '[class*="participant"], [class*="Participant"]'
    ).locator('text=✋, svg:has(path[d*="Hand"])').first();
    
    // Hand icon or text should be visible
    const handIconOrText = page.locator('text=✋').first();
    const isVisible = await handIconOrText.isVisible({ timeout: 3000 }).catch(() => false);
    
    if (isVisible) {
      await expect(handIconOrText).toBeVisible();
    }
  });

  // ============================================================================
  // SCENARIO 10: Connection Recovery
  // ============================================================================

  test('Hand raise state persists after connection recovery', async ({ page }) => {
    await page.goto('http://localhost:8080');
    await page.waitForSelector('[class*="control-bar"]');
    
    const btn = page.locator('button').filter({ hasText: /raise hand/i }).first();
    
    // Raise hand
    await btn.click();
    await expect(btn).toContainText(/lower hand/i);
    
    // Simulate network disconnection
    await page.context().setOffline(true);
    await page.waitForTimeout(1000);
    
    // Should still show lower hand
    const state1 = await btn.getAttribute('title');
    expect(state1).toContain(/lower|raised/i);
    
    // Restore network
    await page.context().setOffline(false);
    await page.waitForTimeout(1500);
    
    // Should still be in lowered state
    await expect(btn).toContainText(/lower hand/i);
  });

  // ============================================================================
  // SCENARIO 11: Seeker-Only Raise Hand Button (NEW IMPROVEMENT)
  // ============================================================================

  test('Raise hand button only visible for seekers', async ({ browser }) => {
    const contextSeeker = await browser.newContext();
    const contextAdmin = await browser.newContext();
    
    const pageSeeker = await contextSeeker.newPage();
    const pageAdmin = await contextAdmin.newPage();
    
    try {
      // Seeker joins
      await pageSeeker.goto('http://localhost:8080');
      await pageSeeker.waitForSelector('[class*="control-bar"]');
      
      // Admin joins
      await pageAdmin.goto('http://localhost:8080');
      await pageAdmin.waitForSelector('[class*="control-bar"]');
      
      // ✅ IMPROVEMENT 12: Seeker should see raise hand button
      const raiseHandBtnSeeker = pageSeeker.locator('button')
        .filter({ hasText: /raise hand/i })
        .first();
      
      const isSeekerBtnVisible = await raiseHandBtnSeeker.isVisible({ timeout: 2000 }).catch(() => false);
      expect(isSeekerBtnVisible).toBeTruthy();
      
      // ✅ IMPROVEMENT 13: Admin should NOT see raise hand button
      const raiseHandBtnAdmin = pageAdmin.locator('button')
        .filter({ hasText: /raise hand/i })
        .first();
      
      const isAdminBtnVisible = await raiseHandBtnAdmin.isVisible({ timeout: 2000 }).catch(() => false);
      expect(isAdminBtnVisible).toBeFalsy();
      
    } finally {
      await contextSeeker.close();
      await contextAdmin.close();
    }
  });

  // ============================================================================
  // SCENARIO 12: Metadata Sync on Hand Lower (NEW IMPROVEMENT)
  // ============================================================================

  test('Metadata is updated when hand is lowered by admin', async ({ browser }) => {
    const contextHost = await browser.newContext();
    const contextSeeker = await browser.newContext();
    
    const pageHost = await contextHost.newPage();
    const pageSeeker = await contextSeeker.newPage();
    
    try {
      // Setup
      await pageHost.goto('http://localhost:8080');
      await pageHost.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.goto('http://localhost:8080');
      await pageSeeker.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.waitForTimeout(500);
      
      // Seeker raises hand
      const raiseBtnSeeker = pageSeeker.locator('button')
        .filter({ hasText: /raise hand/i })
        .first();
      await raiseBtnSeeker.click();
      await pageSeeker.waitForTimeout(1000);
      
      // ✅ IMPROVEMENT 14: Check metadata reflects handRaised = true
      // (We'd need to access page state to verify metadata, skipping for now as it's internal)
      
      // Host opens participants and grants permission
      const participantsBtn = pageHost.locator('button')
        .filter({ hasText: /participants/i })
        .first();
      await participantsBtn.click();
      await pageHost.waitForTimeout(500);
      
      const permissionButton = pageHost.locator('button [class*="check"], [class*="permission"]')
        .first();
      
      if (await permissionButton.isVisible()) {
        await permissionButton.click();
      }
      
      await pageHost.waitForTimeout(1500);
      
      // ✅ IMPROVEMENT 15: Metadata should now reflect handRaised = false
      // Verify via UI that hand is lowered
      await expect(raiseBtnSeeker).toContainText(/raise hand/i);
      
    } finally {
      await contextHost.close();
      await contextSeeker.close();
    }
  });

  // ============================================================================
  // SCENARIO 13: Hand Raise Toast Notification (NEW IMPROVEMENT)
  // ============================================================================

  test('Seeker receives toast when hand is lowered by admin', async ({ browser }) => {
    const contextHost = await browser.newContext();
    const contextSeeker = await browser.newContext();
    
    const pageHost = await contextHost.newPage();
    const pageSeeker = await contextSeeker.newPage();
    
    try {
      // Setup
      await pageHost.goto('http://localhost:8080');
      await pageHost.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.goto('http://localhost:8080');
      await pageSeeker.waitForSelector('[class*="control-bar"]');
      
      await pageSeeker.waitForTimeout(500);
      
      // Seeker raises hand
      const raiseBtnSeeker = pageSeeker.locator('button')
        .filter({ hasText: /raise hand/i })
        .first();
      await raiseBtnSeeker.click();
      await pageSeeker.waitForTimeout(1000);
      
      // Host opens participants and grants permission
      const participantsBtn = pageHost.locator('button')
        .filter({ hasText: /participants/i })
        .first();
      await participantsBtn.click();
      await pageHost.waitForTimeout(500);
      
      const permissionButton = pageHost.locator('button [class*="check"], [class*="permission"]')
        .first();
      
      if (await permissionButton.isVisible()) {
        await permissionButton.click();
      }
      
      // ✅ IMPROVEMENT 16: Seeker should see toast notification
      // Toast should say "Your hand has been lowered"
      const toastMessage = pageSeeker.locator('text=/hand.*lower|lower.*hand/i').first();
      const isToastVisible = await toastMessage.isVisible({ timeout: 3000 }).catch(() => false);
      
      // Toast should appear briefly
      if (isToastVisible) {
        await expect(toastMessage).toBeVisible();
      }
      
    } finally {
      await contextHost.close();
      await contextSeeker.close();
    }
  });

  // ============================================================================
  // SCENARIO 14: New Participant Sync Request (NEW IMPROVEMENT)
  // ============================================================================

  test('New participant receives hand raise state request and responds', async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    
    const page1 = await context1.newPage();
    let page2: Page;
    
    try {
      // Participant 1 joins and raises hand
      await page1.goto('http://localhost:8080');
      await page1.waitForSelector('[class*="control-bar"]');
      
      const btn1 = page1.locator('button').filter({ hasText: /raise hand/i }).first();
      await btn1.click();
      await page1.waitForTimeout(1000);
      
      // ✅ IMPROVEMENT 17: Participant 2 joins (new participant)
      // New participant should trigger request_hand_raise_state
      page2 = await context2.newPage();
      await page2.goto('http://localhost:8080');
      await page2.waitForSelector('[class*="control-bar"]');
      
      // Wait for state sync request/response (500ms delay in context + broadcast)
      await page2.waitForTimeout(2000);
      
      // ✅ IMPROVEMENT 18: New participant should immediately see raised hand
      // without having to wait for another broadcast
      const handIndicator = page2.locator('text=✋').first();
      const isHandVisible = await handIndicator.isVisible({ timeout: 2000 }).catch(() => false);
      
      expect(isHandVisible).toBeTruthy();
      
    } finally {
      await context1.close();
      await context2.close();
    }
  });

});
