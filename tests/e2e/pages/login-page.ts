import { Page, Locator } from '@playwright/test';

/**
 * Login Page Object Model
 * 
 * Encapsulates all login page elements and interactions.
 * Makes tests more readable and maintainable by abstracting page details.
 * 
 * Usage:
 *   const loginPage = new LoginPage(page);
 *   await loginPage.goto();
 *   await loginPage.login('user@example.com', 'password');
 */
export class LoginPage {
  readonly page: Page;
  
  // Page elements
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly forgotPasswordLink: Locator;
  readonly signUpLink: Locator;
  readonly errorMessage: Locator;
  readonly successMessage: Locator;
  readonly loadingSpinner: Locator;

  constructor(page: Page) {
    this.page = page;
    
    // Use semantic selectors (best practice)
    this.emailInput = page.getByLabel(/email/i);
    this.passwordInput = page.getByLabel(/password/i);
    this.submitButton = page.getByRole('button', { name: /login|sign in/i });
    this.forgotPasswordLink = page.getByRole('link', { name: /forgot password|reset password/i });
    this.signUpLink = page.getByRole('link', { name: /sign up|register|create account/i });
    
    // Alerts and messages
    this.errorMessage = page.locator('[role="alert"]').filter({ hasText: /error|invalid|failed/i });
    this.successMessage = page.locator('[role="alert"]').filter({ hasText: /success|welcome|logged/i });
    this.loadingSpinner = page.locator('[data-testid="loading-spinner"]');
  }

  /**
   * Navigate to login page
   */
  async goto() {
    await this.page.goto('/auth');
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Login with email and password
   */
  async login(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    
    // Click submit and wait for navigation
    await Promise.all([
      this.page.waitForNavigation(),
      this.submitButton.click(),
    ]);
  }

  /**
   * Login without waiting for navigation (for error testing)
   */
  async loginWithoutNavigation(email: string, password: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  /**
   * Wait for error message
   */
  async waitForErrorMessage() {
    await this.errorMessage.waitFor({ state: 'visible', timeout: 5000 });
  }

  /**
   * Wait for success message
   */
  async waitForSuccessMessage() {
    await this.successMessage.waitFor({ state: 'visible', timeout: 5000 });
  }

  /**
   * Get error message text
   */
  async getErrorMessage(): Promise<string> {
    await this.waitForErrorMessage();
    return await this.errorMessage.textContent() || '';
  }

  /**
   * Click forgot password link
   */
  async clickForgotPassword() {
    await this.forgotPasswordLink.click();
    await this.page.waitForNavigation();
  }

  /**
   * Click sign up link
   */
  async clickSignUp() {
    await this.signUpLink.click();
    await this.page.waitForNavigation();
  }

  /**
   * Check if form is visible
   */
  async isFormVisible(): Promise<boolean> {
    return await this.emailInput.isVisible();
  }

  /**
   * Clear form fields
   */
  async clearForm() {
    await this.emailInput.clear();
    await this.passwordInput.clear();
  }

  /**
   * Get form validation errors
   */
  async getValidationErrors() {
    const errors: { [key: string]: string } = {};
    
    // Check email validation
    const emailError = this.emailInput.evaluate((el: HTMLInputElement) => el.validationMessage);
    if (emailError) errors.email = await emailError;
    
    // Check password validation
    const passwordError = this.passwordInput.evaluate((el: HTMLInputElement) => el.validationMessage);
    if (passwordError) errors.password = await passwordError;
    
    return errors;
  }

  /**
   * Check if submit button is enabled
   */
  async isSubmitButtonEnabled(): Promise<boolean> {
    return await this.submitButton.isEnabled();
  }

  /**
   * Check if loading spinner is visible
   */
  async isLoading(): Promise<boolean> {
    try {
      return await this.loadingSpinner.isVisible({ timeout: 1000 });
    } catch {
      return false;
    }
  }
}
