import { Page, Locator } from '@playwright/test';

/**
 * Profile Page Object Model
 * 
 * Encapsulates profile page elements and interactions
 */
export class ProfilePage {
  readonly page: Page;
  readonly heading: Locator;
  readonly emailInput: Locator;
  readonly nameInput: Locator;
  readonly editButton: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly avatarImage: Locator;
  readonly uploadButton: Locator;
  readonly successMessage: Locator;
  readonly errorMessage: Locator;

  constructor(page: Page) {
    this.page = page;
    
    this.heading = page.locator('h1, h2').filter({ hasText: /profile|account/i }).first();
    this.emailInput = page.locator('input[type="email"]').first();
    this.nameInput = page.locator('input[type="text"]').first();
    this.editButton = page.locator('button').filter({ hasText: /edit/i }).first();
    this.saveButton = page.locator('button').filter({ hasText: /save|update/i }).first();
    this.cancelButton = page.locator('button').filter({ hasText: /cancel/i }).first();
    this.avatarImage = page.locator('img[alt*="profile" i], img[alt*="avatar" i]').first();
    this.uploadButton = page.locator('button').filter({ hasText: /upload|change.*photo/i }).first();
    this.successMessage = page.locator('[role="alert"]').filter({ hasText: /success/i });
    this.errorMessage = page.locator('[role="alert"]').filter({ hasText: /error/i });
  }

  async goto() {
    await this.page.goto('/profile');
    await this.page.waitForLoadState('networkidle');
  }

  async updateName(name: string) {
    if (await this.editButton.isVisible()) {
      await this.editButton.click();
      await this.page.waitForTimeout(500);
    }
    
    await this.nameInput.clear();
    await this.nameInput.fill(name);
  }

  async saveChanges() {
    await this.saveButton.click();
    await this.page.waitForTimeout(1000);
  }

  async isSuccessVisible(): Promise<boolean> {
    return await this.successMessage.isVisible({ timeout: 5000 }).catch(() => false);
  }

  async isErrorVisible(): Promise<boolean> {
    return await this.errorMessage.isVisible({ timeout: 5000 }).catch(() => false);
  }
}

/**
 * Community Page Object Model
 */
export class CommunityPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly createPostButton: Locator;
  readonly postTitleInput: Locator;
  readonly postContentInput: Locator;
  readonly submitPostButton: Locator;
  readonly cancelButton: Locator;
  readonly searchInput: Locator;
  readonly posts: Locator;
  readonly firstPost: Locator;

  constructor(page: Page) {
    this.page = page;
    
    this.heading = page.locator('h1, h2').filter({ hasText: /community|forum/i }).first();
    this.createPostButton = page.locator('button, a').filter({ hasText: /create|new.*post/i }).first();
    this.postTitleInput = page.locator('input[type="text"], input[placeholder*="title" i]').first();
    this.postContentInput = page.locator('textarea, [contenteditable="true"]').first();
    this.submitPostButton = page.locator('button').filter({ hasText: /post|submit|create/i }).first();
    this.cancelButton = page.locator('button').filter({ hasText: /cancel/i }).first();
    this.searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
    this.posts = page.locator('[class*="post"], article, [class*="card"]');
    this.firstPost = this.posts.first();
  }

  async goto() {
    await this.page.goto('/community');
    await this.page.waitForLoadState('networkidle');
  }

  async openCreatePostForm() {
    await this.createPostButton.click();
    await this.page.waitForTimeout(1000);
  }

  async createPost(title: string, content: string) {
    await this.openCreatePostForm();
    
    if (await this.postTitleInput.isVisible()) {
      await this.postTitleInput.fill(title);
    }
    
    if (await this.postContentInput.isVisible()) {
      await this.postContentInput.fill(content);
    }
    
    await this.submitPostButton.click();
    await this.page.waitForTimeout(2000);
  }

  async searchPosts(query: string) {
    if (await this.searchInput.isVisible()) {
      await this.searchInput.fill(query);
      await this.page.waitForTimeout(1500);
    }
  }

  async clickFirstPost() {
    await this.firstPost.click();
    await this.page.waitForTimeout(1000);
  }

  async getPostCount(): Promise<number> {
    return await this.posts.count();
  }
}

/**
 * Calendar Page Object Model
 */
export class CalendarPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly previousMonthButton: Locator;
  readonly nextMonthButton: Locator;
  readonly createEventButton: Locator;
  readonly events: Locator;
  readonly firstEvent: Locator;
  readonly monthYearDisplay: Locator;

  constructor(page: Page) {
    this.page = page;
    
    this.heading = page.locator('h1, h2').filter({ hasText: /calendar|events/i }).first();
    this.previousMonthButton = page.locator('button').filter({ hasText: /prev|previous|<|‹/i }).first();
    this.nextMonthButton = page.locator('button').filter({ hasText: /next|>|›/i }).first();
    this.createEventButton = page.locator('button, a').filter({ hasText: /create|new.*event/i }).first();
    this.events = page.locator('[class*="event"], [class*="card"]');
    this.firstEvent = this.events.first();
    this.monthYearDisplay = page.locator('text=/january|february|march|april|may|june|july|august|september|october|november|december/i').first();
  }

  async goto() {
    await this.page.goto('/calendar');
    await this.page.waitForLoadState('networkidle');
  }

  async goToPreviousMonth() {
    await this.previousMonthButton.click();
    await this.page.waitForTimeout(1000);
  }

  async goToNextMonth() {
    await this.nextMonthButton.click();
    await this.page.waitForTimeout(1000);
  }

  async clickFirstEvent() {
    if (await this.firstEvent.isVisible()) {
      await this.firstEvent.click();
      await this.page.waitForTimeout(1000);
    }
  }

  async getCurrentMonth(): Promise<string | null> {
    return await this.monthYearDisplay.textContent();
  }

  async getEventCount(): Promise<number> {
    return await this.events.count();
  }
}

/**
 * Organizations Page Object Model
 */
export class OrganizationsPage {
  readonly page: Page;
  readonly heading: Locator;
  readonly createButton: Locator;
  readonly organizations: Locator;
  readonly firstOrganization: Locator;
  readonly searchInput: Locator;

  constructor(page: Page) {
    this.page = page;
    
    this.heading = page.locator('h1, h2').filter({ hasText: /organization/i }).first();
    this.createButton = page.locator('button, a').filter({ hasText: /create|new/i }).first();
    this.organizations = page.locator('[class*="card"], [class*="organization"]');
    this.firstOrganization = this.organizations.first();
    this.searchInput = page.locator('input[type="search"], input[placeholder*="search" i]').first();
  }

  async goto() {
    await this.page.goto('/organizations');
    await this.page.waitForLoadState('networkidle');
  }

  async clickCreate() {
    await this.createButton.click();
    await this.page.waitForTimeout(1000);
  }

  async searchOrganizations(query: string) {
    if (await this.searchInput.isVisible()) {
      await this.searchInput.fill(query);
      await this.page.waitForTimeout(1500);
    }
  }

  async getOrganizationCount(): Promise<number> {
    return await this.organizations.count();
  }
}

/**
 * Video Session Page Object Model
 */
export class VideoSessionPage {
  readonly page: Page;
  readonly micButton: Locator;
  readonly cameraButton: Locator;
  readonly handRaiseButton: Locator;
  readonly leaveButton: Locator;
  readonly screenShareButton: Locator;
  readonly participantsList: Locator;
  readonly chatArea: Locator;
  readonly controlBar: Locator;

  constructor(page: Page) {
    this.page = page;
    
    this.micButton = page.locator('button').filter({ hasText: /mic|mute|unmute/i }).first();
    this.cameraButton = page.locator('button').filter({ hasText: /camera|video/i }).first();
    this.handRaiseButton = page.locator('button').filter({ hasText: /raise.*hand|hand|lower.*hand/i }).first();
    this.leaveButton = page.locator('button').filter({ hasText: /leave|exit|end/i }).first();
    this.screenShareButton = page.locator('button').filter({ hasText: /share.*screen|screen.*share/i }).first();
    this.participantsList = page.locator('[class*="participant"]').first();
    this.chatArea = page.locator('[class*="chat"], [class*="message"]').first();
    this.controlBar = page.locator('[class*="control-bar"]').first();
  }

  async goto(roomId: string = 'test-room') {
    await this.page.goto(`/session/${roomId}`);
    await this.page.waitForLoadState('networkidle');
  }

  async toggleMic() {
    if (await this.micButton.isVisible()) {
      await this.micButton.click();
      await this.page.waitForTimeout(500);
    }
  }

  async toggleCamera() {
    if (await this.cameraButton.isVisible()) {
      await this.cameraButton.click();
      await this.page.waitForTimeout(500);
    }
  }

  async raiseHand() {
    await this.handRaiseButton.click();
    await this.page.waitForTimeout(1000);
  }

  async lowerHand() {
    await this.handRaiseButton.click();
    await this.page.waitForTimeout(1000);
  }

  async leaveSession() {
    if (await this.leaveButton.isVisible()) {
      await this.leaveButton.click();
      await this.page.waitForTimeout(1000);
    }
  }

  async isControlBarVisible(): Promise<boolean> {
    return await this.controlBar.isVisible({ timeout: 5000 }).catch(() => false);
  }

  async areParticipantsVisible(): Promise<boolean> {
    return await this.participantsList.isVisible({ timeout: 3000 }).catch(() => false);
  }
}
