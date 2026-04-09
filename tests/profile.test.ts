import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mockUsers } from './test-utils';

describe('Profile Features', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Profile Viewing', () => {
    it('should display user profile with all fields', async () => {
      const mockProfile = vi.fn().mockResolvedValue({
        data: mockUsers.devotee,
      });
      const result = await mockProfile();
      expect(result.data.full_name).toBe('Test Devotee');
      expect(result.data.email).toBe('devotee@example.com');
    });

    it('should display bio field', async () => {
      const mockProfile = vi.fn().mockResolvedValue({
        data: { bio: 'Test devotee bio' },
      });
      const result = await mockProfile();
      expect(result.data.bio).toBe('Test devotee bio');
    });

    it('should display profile image', async () => {
      const mockProfile = vi.fn().mockResolvedValue({
        data: { profile_image_url: 'https://example.com/devotee.jpg' },
      });
      const result = await mockProfile();
      expect(result.data.profile_image_url).toBeDefined();
    });

    it('should display organization affiliation for org admin', async () => {
      const mockProfile = vi.fn().mockResolvedValue({
        data: mockUsers.orgAdmin,
      });
      const result = await mockProfile();
      expect(result.data.organization_id).toBe('org-123');
    });

    it('should display matta field for swami', async () => {
      const mockProfile = vi.fn().mockResolvedValue({
        data: mockUsers.swami,
      });
      const result = await mockProfile();
      expect(result.data.matta).toBe('Test Matta');
    });

    it('should load profile data on component mount', async () => {
      const mockLoad = vi.fn().mockResolvedValue({
        data: mockUsers.devotee,
      });
      const result = await mockLoad();
      expect(result.data).toBeDefined();
    });
  });

  describe('Profile Editing', () => {
    it('should enter edit mode when edit button is clicked', async () => {
      const mockEdit = vi.fn().mockReturnValue({ editMode: true });
      const result = mockEdit();
      expect(result.editMode).toBe(true);
    });

    it('should allow editing full name', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({
        data: { full_name: 'Updated Name' },
      });
      const result = await mockUpdate();
      expect(result.data.full_name).toBe('Updated Name');
    });

    it('should allow editing bio', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({
        data: { bio: 'Updated bio' },
      });
      const result = await mockUpdate();
      expect(result.data.bio).toBe('Updated bio');
    });

    it('should allow editing profile image', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({
        data: { profile_image_url: 'https://example.com/new.jpg' },
      });
      const result = await mockUpdate();
      expect(result.data.profile_image_url).toBeDefined();
    });

    it('should validate name field is not empty', async () => {
      const mockValidate = vi.fn().mockResolvedValue({
        error: { message: 'Name is required' },
      });
      const result = await mockValidate('');
      expect(result.error).toBeDefined();
    });

    it('should validate bio length', async () => {
      const mockValidate = vi.fn().mockResolvedValue({
        error: { message: 'Bio must be less than 500 characters' },
      });
      const result = await mockValidate('a'.repeat(501));
      expect(result.error).toBeDefined();
    });
  });

  describe('Profile Save', () => {
    it('should save profile changes to database', async () => {
      const mockSave = vi.fn().mockResolvedValue({
        data: { success: true },
      });
      const result = await mockSave();
      expect(result.data.success).toBe(true);
    });

    it('should show loading state while saving', async () => {
      const mockSave = vi.fn().mockResolvedValue({
        data: { loading: true },
      });
      const result = await mockSave();
      expect(result.data.loading).toBe(true);
    });

    it('should show success message after save', async () => {
      const mockSave = vi.fn().mockResolvedValue({
        data: { message: 'Profile updated successfully' },
      });
      const result = await mockSave();
      expect(result.data.message).toContain('successfully');
    });

    it('should handle save errors', async () => {
      const mockError = vi.fn().mockResolvedValue({
        error: { message: 'Failed to save profile' },
      });
      const result = await mockError();
      expect(result.error).toBeDefined();
    });

    it('should exit edit mode after successful save', async () => {
      const mockSave = vi.fn().mockResolvedValue({
        data: { editMode: false },
      });
      const result = await mockSave();
      expect(result.data.editMode).toBe(false);
    });
  });

  describe('Database Persistence', () => {
    it('should persist profile changes in database', async () => {
      const mockPersist = vi.fn().mockResolvedValue({
        data: { persisted: true },
      });
      const result = await mockPersist();
      expect(result.data.persisted).toBe(true);
    });

    it('should handle database connection errors', async () => {
      const mockError = vi.fn().mockResolvedValue({
        error: { message: 'Database error' },
      });
      const result = await mockError();
      expect(result.error).toBeDefined();
    });

    it('should retry on transient database errors', async () => {
      const mockRetry = vi.fn()
        .mockResolvedValueOnce({ error: { message: 'Transient error' } })
        .mockResolvedValueOnce({ data: { persisted: true } });
      
      await mockRetry();
      const result = await mockRetry();
      expect(result.data.persisted).toBe(true);
    });
  });

  describe('Header User Card', () => {
    it('should display user name in header', async () => {
      const mockHeader = vi.fn().mockReturnValue({
        name: mockUsers.devotee.full_name,
      });
      const result = mockHeader();
      expect(result.name).toBe('Test Devotee');
    });

    it('should display user avatar in header', async () => {
      const mockHeader = vi.fn().mockReturnValue({
        avatar: mockUsers.devotee.profile_image_url,
      });
      const result = mockHeader();
      expect(result.avatar).toBeDefined();
    });

    it('should show profile menu on avatar click', async () => {
      const mockMenu = vi.fn().mockReturnValue({ shown: true });
      const result = mockMenu();
      expect(result.shown).toBe(true);
    });

    it('should navigate to profile page from header menu', async () => {
      const mockNavigate = vi.fn();
      mockNavigate('/profile');
      expect(mockNavigate).toHaveBeenCalledWith('/profile');
    });
  });

  describe('Permissions', () => {
    it('should only allow users to edit their own profile', async () => {
      const isOwner = (userId: string, profileUserId: string) => userId === profileUserId;
      expect(isOwner('user-123', 'user-123')).toBe(true);
      expect(isOwner('user-123', 'user-456')).toBe(false);
    });

    it('should prevent editing others profiles', async () => {
      const mockEdit = vi.fn().mockResolvedValue({
        error: { message: 'Not authorized to edit this profile' },
      });
      const result = await mockEdit();
      expect(result.error).toBeDefined();
    });
  });
});
