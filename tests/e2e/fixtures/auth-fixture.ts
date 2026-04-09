import { test as base, expect } from '@playwright/test';

/**
 * Authenticated Page Fixture
 * 
 * Automatically handles authentication before each test.
 * Usage in test file:
 *   import { test, expect } from './fixtures/auth-fixture';
 *   test('my authenticated test', async ({ authenticatedPage }) => {
 *     await authenticatedPage.goto('/dashboard');
 *   });
 */

type AuthFixtures = {
  authenticatedPage: typeof base;
  userEmail: string;
  userPassword: string;
};

export const test = base.extend<AuthFixtures>({
  userEmail: async ({}, use) => {
    // Test user credentials - in production, use environment variables
    const email = process.env.TEST_USER_EMAIL || 'testuser@example.com';
    await use(email);
  },

  userPassword: async ({}, use) => {
    const password = process.env.TEST_USER_PASSWORD || 'Test@12345';
    await use(password);
  },

  authenticatedPage: async ({ page, userEmail, userPassword }, use) => {
    // Navigate to login page
    await page.goto('/auth');

    // Wait for login form to load
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });

    // Perform login
    await page.getByLabel(/email/i).fill(userEmail);
    await page.getByLabel(/password/i).fill(userPassword);
    
    // Click login button and wait for navigation
    await Promise.all([
      page.waitForNavigation(),
      page.getByRole('button', { name: /login|sign in/i }).click(),
    ]);

    // Verify we're on the dashboard
    await expect(page).toHaveURL(/^http.*\/$/, { timeout: 10000 });

    // Verify logged in state by checking for user menu or dashboard element
    const userMenu = page.getByRole('button', { name: /account|profile|menu/i });
    await expect(userMenu).toBeVisible({ timeout: 5000 });

    // Make authenticated page available to test
    await use(page);

    // Cleanup: logout
    try {
      const userMenuButton = page.getByRole('button', { name: /account|profile|menu/i });
      await userMenuButton.click();
      
      const logoutButton = page.getByRole('menuitem', { name: /logout|sign out|exit/i });
      await logoutButton.click();
      
      // Wait for logout to complete
      await expect(page).toHaveURL(/\/auth/, { timeout: 5000 });
    } catch (error) {
      // Logout might fail in some cases, continue anyway
      console.warn('Logout failed, continuing cleanup:', error);
    }
  },
});

export { expect };
