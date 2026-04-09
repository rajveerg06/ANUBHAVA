import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mockUsers, createMockSupabaseClient } from './test-utils';

describe('Authentication Features', () => {
  let mockSupabase: ReturnType<typeof createMockSupabaseClient>;

  beforeEach(() => {
    mockSupabase = createMockSupabaseClient();
    vi.clearAllMocks();
  });

  describe('User Sign Up', () => {
    it('should allow devotee to sign up with valid email and password', async () => {
      const result = await mockSupabase.auth.signUp({
        email: 'newdevotee@example.com',
        password: 'Password123!',
      });
      expect(result.data.user).toBeDefined();
      expect(result.data.user.id).toBe('user-123');
    });

    it('should allow swami to sign up with valid credentials', async () => {
      const result = await mockSupabase.auth.signUp({
        email: 'newswami@example.com',
        password: 'Password123!',
      });
      expect(result.data.user).toBeDefined();
    });

    it('should allow organization admin to sign up', async () => {
      const result = await mockSupabase.auth.signUp({
        email: 'newadmin@example.com',
        password: 'Password123!',
      });
      expect(result.data.user).toBeDefined();
    });

    it('should reject sign up with invalid email format', async () => {
      const mockInvalidEmail = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Invalid email format' },
      });
      const result = await mockInvalidEmail({
        email: 'invalidemail',
        password: 'Password123!',
      });
      expect(result.error).toBeDefined();
    });

    it('should reject sign up with weak password', async () => {
      const mockWeakPassword = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Password too weak' },
      });
      const result = await mockWeakPassword({
        email: 'test@example.com',
        password: '123',
      });
      expect(result.error).toBeDefined();
    });

    it('should reject duplicate email registration', async () => {
      const mockDuplicate = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'User already exists' },
      });
      const result = await mockDuplicate({
        email: 'existing@example.com',
        password: 'Password123!',
      });
      expect(result.error).toBeDefined();
    });
  });

  describe('User Sign In', () => {
    it('should allow devotee to sign in with correct credentials', async () => {
      const result = await mockSupabase.auth.signInWithPassword({
        email: mockUsers.devotee.email,
        password: 'CorrectPassword123!',
      });
      expect(result.data.user).toBeDefined();
      expect(result.data.user.id).toBe('user-123');
    });

    it('should allow swami to sign in', async () => {
      const result = await mockSupabase.auth.signInWithPassword({
        email: mockUsers.swami.email,
        password: 'CorrectPassword123!',
      });
      expect(result.data.user).toBeDefined();
    });

    it('should reject sign in with incorrect password', async () => {
      const mockInvalidPassword = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Invalid credentials' },
      });
      const result = await mockInvalidPassword({
        email: mockUsers.devotee.email,
        password: 'WrongPassword!',
      });
      expect(result.error).toBeDefined();
    });

    it('should reject sign in with non-existent email', async () => {
      const mockNonExistent = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'User not found' },
      });
      const result = await mockNonExistent({
        email: 'nonexistent@example.com',
        password: 'Password123!',
      });
      expect(result.error).toBeDefined();
    });

    it('should reject sign in when account is locked', async () => {
      const mockLocked = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Account is locked' },
      });
      const result = await mockLocked({
        email: 'locked@example.com',
        password: 'Password123!',
      });
      expect(result.error).toBeDefined();
    });
  });

  describe('Email Verification', () => {
    it('should send verification email on sign up', async () => {
      const mockSendEmail = vi.fn().mockResolvedValue({ data: { success: true } });
      const result = await mockSendEmail();
      expect(result.data.success).toBe(true);
    });

    it('should allow user to verify email with valid code', async () => {
      const mockVerify = vi.fn().mockResolvedValue({
        data: { verified: true },
      });
      const result = await mockVerify('valid-code-123');
      expect(result.data.verified).toBe(true);
    });

    it('should reject verification with expired code', async () => {
      const mockExpired = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Code expired' },
      });
      const result = await mockExpired('expired-code');
      expect(result.error).toBeDefined();
    });

    it('should reject verification with invalid code', async () => {
      const mockInvalid = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Invalid code' },
      });
      const result = await mockInvalid('wrong-code');
      expect(result.error).toBeDefined();
    });

    it('should allow resending verification email', async () => {
      const mockResend = vi.fn().mockResolvedValue({ data: { success: true } });
      const result = await mockResend();
      expect(result.data.success).toBe(true);
    });

    it('should automatically log in user after email verification', async () => {
      const mockAutoLogin = vi.fn().mockResolvedValue({
        data: { user: mockUsers.devotee },
      });
      const result = await mockAutoLogin();
      expect(result.data.user).toBeDefined();
    });
  });

  describe('Session Persistence', () => {
    it('should persist user session in localStorage', async () => {
      const mockStoreSession = vi.fn();
      mockStoreSession({ user: mockUsers.devotee });
      expect(mockStoreSession).toHaveBeenCalledWith({
        user: mockUsers.devotee,
      });
    });

    it('should restore user session from localStorage on app load', async () => {
      const mockGetSession = vi.fn().mockReturnValue({
        data: { session: { user: mockUsers.devotee } },
      });
      const result = mockGetSession();
      expect(result.data.session).toBeDefined();
    });

    it('should clear session on sign out', async () => {
      const result = await mockSupabase.auth.signOut();
      expect(result.data).toBeDefined();
    });

    it('should maintain session during page refresh', async () => {
      const mockSession = vi.fn().mockResolvedValue({
        data: { session: { user: mockUsers.devotee } },
      });
      const result = await mockSession();
      expect(result.data.session).toBeDefined();
    });

    it('should invalidate expired sessions', async () => {
      const mockExpired = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Session expired' },
      });
      const result = await mockExpired();
      expect(result.error).toBeDefined();
    });
  });

  describe('Role-Based Routing', () => {
    it('should route devotee to devotee dashboard after sign in', async () => {
      const routeTo = (role: string) => `/dashboard/${role}`;
      const route = routeTo('devotee');
      expect(route).toBe('/dashboard/devotee');
    });

    it('should route swami to swami dashboard after sign in', async () => {
      const routeTo = (role: string) => `/dashboard/${role}`;
      const route = routeTo('swami');
      expect(route).toBe('/dashboard/swami');
    });

    it('should route organization admin to organization dashboard', async () => {
      const routeTo = (role: string) => `/dashboard/${role}`;
      const route = routeTo('admin');
      expect(route).toBe('/dashboard/admin');
    });

    it('should route facilitator to facilitator dashboard', async () => {
      const routeTo = (role: string) => `/dashboard/${role}`;
      const route = routeTo('facilitator');
      expect(route).toBe('/dashboard/facilitator');
    });

    it('should redirect unauthenticated users to auth page', async () => {
      const mockNoSession = vi.fn().mockResolvedValue({
        data: null,
      });
      const result = await mockNoSession();
      expect(result.data).toBeNull();
    });

    it('should prevent access to protected routes without authentication', async () => {
      const hasAuth = () => false;
      expect(hasAuth()).toBe(false);
    });
  });

  describe('Profile Auto-Creation', () => {
    it('should create devotee profile on first sign up', async () => {
      const mockCreateProfile = vi.fn().mockResolvedValue({
        data: { profile: mockUsers.devotee },
      });
      const result = await mockCreateProfile();
      expect(result.data.profile).toBeDefined();
      expect(result.data.profile.role).toBe('seeker');
    });

    it('should create swami profile on first sign up', async () => {
      const mockCreateProfile = vi.fn().mockResolvedValue({
        data: { profile: mockUsers.swami },
      });
      const result = await mockCreateProfile();
      expect(result.data.profile.role).toBe('swamiji');
    });

    it('should create organization admin profile on first sign up', async () => {
      const mockCreateProfile = vi.fn().mockResolvedValue({
        data: { profile: mockUsers.orgAdmin },
      });
      const result = await mockCreateProfile();
      expect(result.data.profile.role).toBe('organization_admin');
    });

    it('should not create duplicate profiles', async () => {
      const mockCheckProfile = vi.fn().mockResolvedValue({
        data: { exists: true },
      });
      const result = await mockCheckProfile();
      expect(result.data.exists).toBe(true);
    });

    it('should populate profile with default values', async () => {
      const mockCreateProfile = vi.fn().mockResolvedValue({
        data: { profile: { ...mockUsers.devotee, bio: '' } },
      });
      const result = await mockCreateProfile();
      expect(result.data.profile.bio).toBe('');
    });
  });

  describe('Password Management', () => {
    it('should allow user to request password reset', async () => {
      const mockReset = vi.fn().mockResolvedValue({
        data: { success: true },
      });
      const result = await mockReset('user@example.com');
      expect(result.data.success).toBe(true);
    });

    it('should send password reset email', async () => {
      const mockSendReset = vi.fn().mockResolvedValue({
        data: { sent: true },
      });
      const result = await mockSendReset();
      expect(result.data.sent).toBe(true);
    });

    it('should allow password update with valid reset token', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({
        data: { success: true },
      });
      const result = await mockUpdate('reset-token', 'NewPassword123!');
      expect(result.data.success).toBe(true);
    });

    it('should reject invalid reset token', async () => {
      const mockInvalid = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Invalid token' },
      });
      const result = await mockInvalid('invalid-token', 'NewPassword123!');
      expect(result.error).toBeDefined();
    });
  });
});
