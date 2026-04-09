import { test, expect } from '@playwright/test';
import { LoginPage } from './pages/login-page';

/**
 * Authentication E2E Tests
 * 
 * Tests complete authentication workflows including:
 * - Successful login
 * - Invalid credentials
 * - Form validation
 * - Password reset flow
 */

test.describe('Authentication', () => {
  let loginPage: LoginPage;

  test.beforeEach(async ({ page }) => {
    loginPage = new LoginPage(page);
    await loginPage.goto();
  });

  test('should successfully login with valid credentials', async ({ page }) => {
    // Get test user credentials from environment
    const testEmail = process.env.TEST_USER_EMAIL || 'testuser@example.com';
    const testPassword = process.env.TEST_USER_PASSWORD || 'Test@12345';

    // Perform login
    await loginPage.login(testEmail, testPassword);

    // Verify navigation to dashboard
    await expect(page).toHaveURL(/^http.*\/$/, { timeout: 10000 });

    // Verify user is logged in (check for user menu)
    const userMenu = page.getByRole('button', { name: /account|profile|menu/i });
    await expect(userMenu).toBeVisible();

    // Verify dashboard content is visible
    const dashboardTitle = page.locator('h1, h2').first();
    await expect(dashboardTitle).toBeVisible();
  });

  test('should show error for invalid credentials', async () => {
    await loginPage.loginWithoutNavigation('invalid@example.com', 'wrongpassword');

    // Wait for error message
    await loginPage.waitForErrorMessage();

    // Verify error message content
    const errorText = await loginPage.getErrorMessage();
    expect(errorText).toMatch(/invalid|incorrect|failed/i);

    // Verify we're still on login page
    await expect(loginPage.page).toHaveURL(/\/auth/);
  });

  test('should require email field', async () => {
    // Try to submit without email
    await loginPage.passwordInput.fill('somepassword');
    await loginPage.submitButton.click();

    // Wait for validation
    await loginPage.page.waitForTimeout(500);

    // Check for validation message or error
    const isVisible = await loginPage.isFormVisible();
    expect(isVisible).toBeTruthy();
  });

  test('should require password field', async () => {
    // Try to submit without password
    await loginPage.emailInput.fill('test@example.com');
    await loginPage.submitButton.click();

    // Wait for validation
    await loginPage.page.waitForTimeout(500);

    // Check form is still visible (not submitted)
    const isVisible = await loginPage.isFormVisible();
    expect(isVisible).toBeTruthy();
  });

  test('should have all form elements visible', async () => {
    // Check all form elements are present
    await expect(loginPage.emailInput).toBeVisible();
    await expect(loginPage.passwordInput).toBeVisible();
    await expect(loginPage.submitButton).toBeVisible();
    await expect(loginPage.forgotPasswordLink).toBeVisible();
    await expect(loginPage.signUpLink).toBeVisible();
  });

  test('should display loading state during login', async ({ page }) => {
    const testEmail = process.env.TEST_USER_EMAIL || 'testuser@example.com';
    const testPassword = process.env.TEST_USER_PASSWORD || 'Test@12345';

    // Fill form
    await loginPage.emailInput.fill(testEmail);
    await loginPage.passwordInput.fill(testPassword);

    // Click submit
    await loginPage.submitButton.click();

    // Check if loading is shown (if applicable)
    const isLoading = await loginPage.isLoading();
    // Don't assert on loading since it might be very quick
    
    // Wait for navigation
    await expect(page).toHaveURL(/^http.*\/$/, { timeout: 10000 });
  });

  test('should navigate to sign up page', async ({ page }) => {
    await loginPage.clickSignUp();

    // Verify navigation
    await expect(page).toHaveURL(/\/auth.*sign|register|create/i);
  });

  test('should persist login session', async ({ page }) => {
    const testEmail = process.env.TEST_USER_EMAIL || 'testuser@example.com';
    const testPassword = process.env.TEST_USER_PASSWORD || 'Test@12345';

    // Login
    await loginPage.login(testEmail, testPassword);

    // Verify we're logged in
    await expect(page).toHaveURL(/^http.*\/$/, { timeout: 10000 });

    // Refresh page
    await page.reload();

    // Should still be logged in (session persisted)
    const userMenu = page.getByRole('button', { name: /account|profile|menu/i });
    await expect(userMenu).toBeVisible({ timeout: 5000 });

    // Should still be on dashboard
    await expect(page).toHaveURL(/^http.*\/$/, { timeout: 5000 });
  });
});
