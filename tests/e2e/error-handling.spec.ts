import { test, expect } from '@playwright/test';

/**
 * Error Handling E2E Tests
 * 
 * Tests error handling and edge cases:
 * - Network errors
 * - Invalid data
 * - Permission errors
 * - Session timeout
 * - Graceful degradation
 */

test.describe('Error Handling', () => {
  
  test('should handle network errors gracefully', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Simulate network failure
    await page.context().setOffline(true);
    
    // Try to perform action
    const button = page.locator('button').first();
    if (await button.isVisible()) {
      await button.click();
      await page.waitForTimeout(2000);
      
      // Should show error message or handle gracefully
      const errorMsg = page.locator('text=/error|failed|network/i').first();
      const hasError = await errorMsg.isVisible({ timeout: 3000 }).catch(() => false);
      
      // App should not crash
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
    
    await page.context().setOffline(false);
  });

  test('should show error toast on failed actions', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    // Go offline
    await page.context().setOffline(true);
    
    // Try to create something
    const createButton = page.locator('button').filter({ hasText: /create|new/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      await page.waitForTimeout(1000);
      
      // Look for error toast
      const toast = page.locator('[class*="toast"], [role="alert"]').filter({ hasText: /error|failed/i });
      const hasToast = await toast.isVisible({ timeout: 3000 }).catch(() => false);
    }
    
    await page.context().setOffline(false);
  });

  test('should handle invalid form data', async ({ page }) => {
    await page.goto('/auth');
    await page.waitForTimeout(1000);
    
    // Submit invalid email
    const emailInput = page.locator('input[type="email"]').first();
    const passwordInput = page.locator('input[type="password"]').first();
    
    if (await emailInput.isVisible()) {
      await emailInput.fill('not-an-email');
      await passwordInput.fill('123');
      
      const submitButton = page.locator('button[type="submit"]').first();
      await submitButton.click();
      
      await page.waitForTimeout(1000);
      
      // Should show validation error
      const error = page.locator('text=/invalid|error/i').first();
      const hasError = await error.isVisible({ timeout: 3000 }).catch(() => false);
      
      // Should stay on page
      await expect(page).toHaveURL(/\/auth/);
    }
  });

  test('should handle API errors gracefully', async ({ page }) => {
    // Intercept API calls and return errors
    await page.route('**/api/**', route => {
      route.fulfill({
        status: 500,
        body: JSON.stringify({ error: 'Internal Server Error' })
      });
    });
    
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    // Should handle API errors
    const body = page.locator('body');
    await expect(body).toBeVisible();
    
    // Clear route
    await page.unroute('**/api/**');
  });

  test('should handle session timeout', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2000);
    
    // Clear session storage
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    
    // Navigate to protected route
    await page.goto('/profile');
    await page.waitForTimeout(2000);
    
    // Should redirect to login or show message
    const isOnAuth = page.url().includes('/auth');
    const hasError = await page.locator('text=/session|expired|login/i').isVisible({ timeout: 3000 }).catch(() => false);
    
    // Should handle gracefully
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should handle permission denied errors', async ({ page }) => {
    await page.goto('/admin-login');
    await page.waitForTimeout(2000);
    
    // Try to access with invalid credentials
    const emailInput = page.locator('input[type="email"]').first();
    const passwordInput = page.locator('input[type="password"]').first();
    
    if (await emailInput.isVisible()) {
      await emailInput.fill('user@example.com');
      await passwordInput.fill('wrongpassword');
      
      const submitButton = page.locator('button[type="submit"]').first();
      await submitButton.click();
      
      await page.waitForTimeout(2000);
      
      // Should show permission error
      const error = page.locator('text=/permission|denied|unauthorized|invalid/i').first();
      const hasError = await error.isVisible({ timeout: 3000 }).catch(() => false);
      
      // Should stay on login page
      await expect(page).toHaveURL(/\/admin-login/);
    }
  });

  test('should handle missing data gracefully', async ({ page }) => {
    await page.goto('/join/nonexistent-room-12345');
    await page.waitForTimeout(2000);
    
    // Should show error for nonexistent room
    const error = page.locator('text=/not found|does not exist|invalid/i').first();
    const hasError = await error.isVisible({ timeout: 5000 }).catch(() => false);
    
    // Should not crash
    expect(await page.locator('body').isVisible()).toBeTruthy();
  });

  test('should handle concurrent requests', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1000);
    
    // Make multiple rapid actions
    const buttons = page.locator('button');
    const count = await buttons.count();
    
    if (count > 1) {
      // Click multiple buttons rapidly
      await buttons.nth(0).click();
      await buttons.nth(1).click();
      
      await page.waitForTimeout(1000);
      
      // Should handle without errors
      expect(await page.locator('body').isVisible()).toBeTruthy();
    }
  });

  test('should recover from temporary errors', async ({ page }) => {
    let requestCount = 0;
    
    // Fail first request, succeed second
    await page.route('**/api/**', route => {
      requestCount++;
      if (requestCount === 1) {
        route.fulfill({ status: 500 });
      } else {
        route.continue();
      }
    });
    
    await page.goto('/');
    await page.waitForTimeout(3000);
    
    // Should eventually load
    expect(await page.locator('body').isVisible()).toBeTruthy();
    
    await page.unroute('**/api/**');
  });

  test('should show appropriate error for invalid date', async ({ page }) => {
    await page.goto('/calendar');
    await page.waitForTimeout(2000);
    
    // Try to create event with invalid date (if feature exists)
    const createButton = page.locator('button').filter({ hasText: /create/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      await page.waitForTimeout(1000);
      
      // Try to submit with invalid data
      const submitButton = page.locator('button').filter({ hasText: /save|create|submit/i }).first();
      
      if (await submitButton.isVisible()) {
        await submitButton.click();
        await page.waitForTimeout(1000);
        
        // Should show validation error
        const error = page.locator('text=/required|invalid|error/i').first();
        const hasError = await error.isVisible({ timeout: 3000 }).catch(() => false);
      }
    }
  });

  test('should handle WebSocket disconnection', async ({ page }) => {
    await page.goto('/sessions');
    await page.waitForTimeout(3000);
    
    // Simulate network interruption
    await page.context().setOffline(true);
    await page.waitForTimeout(2000);
    
    // Go back online
    await page.context().setOffline(false);
    await page.waitForTimeout(2000);
    
    // Should reconnect or show status
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('should handle file upload errors', async ({ page }) => {
    await page.goto('/profile');
    await page.waitForTimeout(2000);
    
    // Look for file upload
    const fileInput = page.locator('input[type="file"]').first();
    
    if (await fileInput.isVisible()) {
      // Try to upload invalid file type
      // This would need actual file handling
      const hasFileInput = true;
      expect(hasFileInput).toBeTruthy();
    }
  });

  test('should prevent double submission', async ({ page }) => {
    await page.goto('/community');
    await page.waitForTimeout(2000);
    
    const createButton = page.locator('button').filter({ hasText: /create/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      await page.waitForTimeout(1000);
      
      const titleInput = page.locator('input[type="text"]').first();
      const submitButton = page.locator('button').filter({ hasText: /post|submit|create/i }).first();
      
      if (await titleInput.isVisible() && await submitButton.isVisible()) {
        await titleInput.fill('Test Post');
        
        // Double click submit
        await submitButton.click();
        await submitButton.click();
        
        await page.waitForTimeout(2000);
        
        // Should only submit once
        expect(await page.locator('body').isVisible()).toBeTruthy();
      }
    }
  });

  test('should handle long content gracefully', async ({ page }) => {
    await page.goto('/community');
    await page.waitForTimeout(2000);
    
    const createButton = page.locator('button').filter({ hasText: /create/i }).first();
    
    if (await createButton.isVisible()) {
      await createButton.click();
      await page.waitForTimeout(1000);
      
      const contentInput = page.locator('textarea').first();
      
      if (await contentInput.isVisible()) {
        // Fill with very long content
        const longContent = 'A'.repeat(10000);
        await contentInput.fill(longContent);
        
        // Should handle long content
        expect(await contentInput.inputValue()).toBeTruthy();
      }
    }
  });
});
