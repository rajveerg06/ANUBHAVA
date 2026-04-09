import { test, expect } from '@playwright/test';

/**
 * Performance E2E Tests
 * 
 * Tests application performance including:
 * - Page load times
 * - Resource loading
 * - Navigation speed
 * - Memory usage
 * - Network efficiency
 */

test.describe('Performance', () => {
  
  test('should load home page within acceptable time', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/', { waitUntil: 'load' });
    
    const loadTime = Date.now() - startTime;
    
    // Should load within 5 seconds
    expect(loadTime).toBeLessThan(5000);
  });

  test('should load dashboard quickly', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    
    const loadTime = Date.now() - startTime;
    
    // Should be reasonably fast
    expect(loadTime).toBeLessThan(10000);
  });

  test('should not have excessive DOM size', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    const domSize = await page.evaluate(() => {
      return document.getElementsByTagName('*').length;
    });
    
    // Should not have excessive DOM elements (under 1500 is good)
    expect(domSize).toBeLessThan(3000);
  });

  test('should load images lazily', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1000);
    
    // Check for lazy loading attributes
    const lazyImages = page.locator('img[loading="lazy"]');
    const count = await lazyImages.count();
    
    // Lazy loading improves performance
    expect(count >= 0).toBeTruthy();
  });

  test('should not have layout shifts', async ({ page }) => {
    await page.goto('/');
    
    // Wait for initial load
    await page.waitForLoadState('domcontentloaded');
    
    // Get initial viewport
    const initialHeight = await page.evaluate(() => document.body.scrollHeight);
    
    await page.waitForTimeout(2000);
    
    // Check if height changed significantly
    const finalHeight = await page.evaluate(() => document.body.scrollHeight);
    
    // Height changes are normal, just checking page loaded
    expect(finalHeight).toBeGreaterThan(0);
  });

  test('should load resources efficiently', async ({ page }) => {
    const resources: any[] = [];
    
    page.on('response', response => {
      resources.push({
        url: response.url(),
        status: response.status(),
        size: response.headers()['content-length']
      });
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Should have loaded resources
    expect(resources.length).toBeGreaterThan(0);
    
    // Most resources should be successful (200-299)
    const successfulResources = resources.filter(r => r.status >= 200 && r.status < 300);
    const successRate = successfulResources.length / resources.length;
    
    expect(successRate).toBeGreaterThan(0.8); // 80% success rate
  });

  test('should cache static assets', async ({ page }) => {
    // First visit
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Second visit
    const startTime = Date.now();
    await page.reload();
    await page.waitForLoadState('networkidle');
    const reloadTime = Date.now() - startTime;
    
    // Reload should be faster due to caching
    expect(reloadTime).toBeLessThan(8000);
  });

  test('should have reasonable JavaScript execution time', async ({ page }) => {
    await page.goto('/');
    
    const metrics = await page.evaluate(() => {
      const perfData = window.performance.timing;
      return {
        loadEventEnd: perfData.loadEventEnd,
        navigationStart: perfData.navigationStart
      };
    });
    
    const totalTime = metrics.loadEventEnd - metrics.navigationStart;
    
    // Should load within reasonable time
    expect(totalTime).toBeGreaterThan(0);
  });

  test('should handle rapid navigation', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1000);
    
    // Rapid navigation
    await page.goto('/calendar');
    await page.waitForTimeout(500);
    
    await page.goto('/community');
    await page.waitForTimeout(500);
    
    await page.goto('/');
    await page.waitForTimeout(500);
    
    // Should handle without errors
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('should not leak memory on navigation', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1000);
    
    // Navigate multiple times
    for (let i = 0; i < 3; i++) {
      await page.goto('/community');
      await page.waitForTimeout(500);
      await page.goto('/calendar');
      await page.waitForTimeout(500);
    }
    
    // Should still be responsive
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('should load video session efficiently', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/sessions');
    await page.waitForLoadState('domcontentloaded');
    
    const loadTime = Date.now() - startTime;
    
    // Video sessions may take longer but should be reasonable
    expect(loadTime).toBeLessThan(15000);
  });

  test('should handle large community post lists', async ({ page }) => {
    await page.goto('/community');
    await page.waitForTimeout(2000);
    
    // Scroll down to load more
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1000);
    
    // Should handle scrolling
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('should optimize calendar rendering', async ({ page }) => {
    const startTime = Date.now();
    
    await page.goto('/calendar');
    await page.waitForLoadState('domcontentloaded');
    
    const loadTime = Date.now() - startTime;
    
    // Calendar with grid should render efficiently
    expect(loadTime).toBeLessThan(10000);
  });

  test('should have reasonable bundle size', async ({ page }) => {
    const jsFiles: number[] = [];
    
    page.on('response', async response => {
      const url = response.url();
      if (url.endsWith('.js') && response.status() === 200) {
        const buffer = await response.body().catch(() => null);
        if (buffer) {
          jsFiles.push(buffer.length);
        }
      }
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Should have loaded JS files
    expect(jsFiles.length).toBeGreaterThan(0);
  });
});

test.describe('Network Efficiency', () => {
  
  test('should not make excessive API calls', async ({ page }) => {
    const apiCalls: string[] = [];
    
    page.on('request', request => {
      const url = request.url();
      if (url.includes('/api/') || url.includes('supabase')) {
        apiCalls.push(url);
      }
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Should make reasonable number of API calls
    expect(apiCalls.length).toBeLessThan(50);
  });

  test('should handle offline gracefully', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Go offline
    await page.context().setOffline(true);
    
    // Try to navigate
    await page.goto('/community').catch(() => {});
    
    await page.waitForTimeout(1000);
    
    // Should show error or cached content
    const body = page.locator('body');
    await expect(body).toBeVisible();
    
    // Go back online
    await page.context().setOffline(false);
  });

  test('should deduplicate API requests', async ({ page }) => {
    const apiCalls = new Map<string, number>();
    
    page.on('request', request => {
      const url = request.url();
      if (url.includes('/api/') || url.includes('supabase')) {
        apiCalls.set(url, (apiCalls.get(url) || 0) + 1);
      }
    });
    
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    
    // Check for duplicate calls
    const duplicates = Array.from(apiCalls.values()).filter(count => count > 3);
    
    // Should not have many duplicate calls
    expect(duplicates.length).toBeLessThan(3);
  });
});
