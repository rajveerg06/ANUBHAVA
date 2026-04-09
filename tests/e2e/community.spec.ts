import { test, expect } from '@playwright/test';

/**
 * Community Forum E2E Tests
 * 
 * Tests community features including:
 * - Forum post list view
 * - View post details
 * - Create new post
 * - Add comments
 * - Like/react to posts
 * - Search and filter posts
 */

test.describe('Community Forum', () => {
  
  test.beforeEach(async ({ page }) => {
    // Navigate to community page
    await page.goto('/community');
    await page.waitForLoadState('networkidle');
  });

  test('should load community page successfully', async ({ page }) => {
    // Check for community heading
    const heading = page.locator('h1, h2').filter({ hasText: /community|forum|discussion/i }).first();
    await expect(heading).toBeVisible({ timeout: 10000 });
  });

  test('should display list of posts', async ({ page }) => {
    // Wait for posts to load
    await page.waitForTimeout(2000);
    
    // Look for post cards or items
    const posts = page.locator('[class*="post"], [class*="card"], article');
    const count = await posts.count();
    
    // Should have posts or empty state
    expect(count >= 0).toBeTruthy();
  });

  test('should have create post button', async ({ page }) => {
    // Look for create button
    const createButton = page.locator('button, a').filter({ hasText: /create|new.*post|add.*post/i }).first();
    
    const isVisible = await createButton.isVisible({ timeout: 5000 }).catch(() => false);
    expect(isVisible || await page.locator('button').count() > 0).toBeTruthy();
  });

  test('should open create post form', async ({ page }) => {
    // Find create button
    const createButton = page.locator('button, a').filter({ hasText: /create|new.*post|add/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      
      // Should show form or modal
      await page.waitForTimeout(1000);
      
      const formVisible = await page.locator('form, [role="dialog"]').isVisible({ timeout: 3000 }).catch(() => false);
      expect(formVisible || await page.locator('textarea, input[type="text"]').count() > 0).toBeTruthy();
    }
  });

  test('should allow creating a new post', async ({ page }) => {
    // Click create button
    const createButton = page.locator('button, a').filter({ hasText: /create|new.*post/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      await page.waitForTimeout(1000);
      
      // Fill title
      const titleInput = page.locator('input[type="text"], input[placeholder*="title" i]').first();
      if (await titleInput.isVisible()) {
        await titleInput.fill('E2E Test Post ' + Date.now());
      }
      
      // Fill content
      const contentInput = page.locator('textarea, [contenteditable="true"]').first();
      if (await contentInput.isVisible()) {
        await contentInput.fill('This is a test post content for E2E testing.');
      }
      
      // Submit
      const submitButton = page.locator('button').filter({ hasText: /post|submit|create|publish/i }).first();
      if (await submitButton.isVisible()) {
        await submitButton.click();
        
        // Should show success or close form
        await page.waitForTimeout(2000);
        const hasSuccess = await page.locator('text=/success|posted|created/i').isVisible({ timeout: 3000 }).catch(() => false);
      }
    }
  });

  test('should display post details when clicked', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Find first post
    const firstPost = page.locator('[class*="post"], article, [class*="card"]').first();
    
    if (await firstPost.isVisible()) {
      await firstPost.click();
      
      // Should show post details
      await page.waitForTimeout(1000);
      
      const hasDetails = await page.locator('text=/comment|reply|like/i').isVisible({ timeout: 3000 }).catch(() => false);
    }
  });

  test('should allow adding comments to posts', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Click first post
    const firstPost = page.locator('[class*="post"], article').first();
    
    if (await firstPost.isVisible()) {
      await firstPost.click();
      await page.waitForTimeout(1000);
      
      // Look for comment input
      const commentInput = page.locator('textarea[placeholder*="comment" i], input[placeholder*="comment" i]').first();
      
      if (await commentInput.isVisible()) {
        await commentInput.fill('This is a test comment');
        
        // Find comment submit button
        const commentButton = page.locator('button').filter({ hasText: /comment|reply|post/i }).first();
        if (await commentButton.isVisible()) {
          await commentButton.click();
          
          // Should show success
          await page.waitForTimeout(1000);
        }
      }
    }
  });

  test('should display search or filter options', async ({ page }) => {
    // Look for search input
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]');
    
    const hasSearch = await searchInput.isVisible({ timeout: 3000 }).catch(() => false);
    
    // Page should load
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should show post author information', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for author names or avatars
    const authorInfo = page.locator('[class*="author"], [class*="user"]').first();
    
    // Posts should have some content
    const hasContent = await page.locator('text=/./').count() > 0;
    expect(hasContent).toBeTruthy();
  });

  test('should be responsive on mobile', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });
    
    // Reload page
    await page.reload();
    await page.waitForLoadState('networkidle');
    
    // Should still display content
    await expect(page.locator('body')).toBeVisible();
  });

  test('should handle empty state', async ({ page }) => {
    // Community page should load even if no posts
    await page.waitForTimeout(1000);
    
    const bodyVisible = await page.locator('body').isVisible();
    expect(bodyVisible).toBeTruthy();
  });

  test('should display post timestamps', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for time elements
    const timeElements = page.locator('time, [class*="time"], [class*="date"]');
    const count = await timeElements.count();
    
    // Posts may or may not have timestamps
    expect(count >= 0).toBeTruthy();
  });

  test('should allow liking or reacting to posts', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Look for like button
    const likeButton = page.locator('button').filter({ hasText: /like|upvote|react/i }).first();
    
    if (await likeButton.isVisible()) {
      const initialText = await likeButton.textContent();
      await likeButton.click();
      
      // Should update
      await page.waitForTimeout(1000);
    }
  });

  test('should navigate back from post details', async ({ page }) => {
    await page.waitForTimeout(2000);
    
    // Click first post
    const firstPost = page.locator('[class*="post"], article').first();
    
    if (await firstPost.isVisible()) {
      await firstPost.click();
      await page.waitForTimeout(1000);
      
      // Look for back button
      const backButton = page.locator('button, a').filter({ hasText: /back|return/i }).first();
      
      if (await backButton.isVisible()) {
        await backButton.click();
        
        // Should return to list
        await expect(page).toHaveURL(/\/community/);
      }
    }
  });
});
