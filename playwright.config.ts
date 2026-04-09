import { defineConfig, devices } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * Playwright Configuration
 * 
 * Playwright runs end-to-end tests by automating real browsers.
 * This config defines test directories, browsers, reporters, and web server settings.
 * 
 * More details: https://playwright.dev/docs/test-configuration
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // Test directory containing all E2E tests
  testDir: './tests/e2e',
  
  // Test file pattern
  testMatch: '**/*.spec.ts',
  
  // Run tests in files in parallel (within same file tests run serially)
  fullyParallel: true,
  
  // Fail on test.only in CI
  forbidOnly: !!process.env.CI,
  
  // Retry failed tests in CI
  retries: process.env.CI ? 2 : 0,
  
  // Number of workers - use 1 worker for laptop performance
  workers: 1,
  
  // Reporter configuration
  reporter: [
    ['html'], // HTML report
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  
  // Use settings for all tests
  use: {
    // Base URL for relative URLs in tests
    baseURL: 'http://localhost:8080',
    
    // Collect trace for debugging failed tests
    trace: 'on-first-retry',
    
    // Screenshot on failure
    screenshot: 'only-on-failure',
    
    // Video on failure
    video: 'retain-on-failure',
  },
  
  // Test timeout
  timeout: 30 * 1000, // 30 seconds
  
  // Expect timeout
  expect: {
    timeout: 5000, // 5 seconds for assertions
  },
  
  // Define browsers to test against - Chrome only for laptop performance
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Run your local dev server before starting the tests
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8080',
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000, // 2 minutes to start server
  },

  // Global test setup (runs before all tests)
  globalSetup: path.resolve(__dirname, './tests/e2e/global-setup.ts'),
  
  // Global test teardown (runs after all tests)
  globalTeardown: path.resolve(__dirname, './tests/e2e/global-teardown.ts'),
});
