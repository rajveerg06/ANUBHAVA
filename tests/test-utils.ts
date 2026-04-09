import { vi } from 'vitest';

/**
 * Mock Supabase client for testing
 */
export const createMockSupabaseClient = () => ({
  auth: {
    signUp: vi.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }),
    signInWithPassword: vi.fn().mockResolvedValue({ data: { user: { id: 'user-123' } } }),
    signOut: vi.fn().mockResolvedValue({ data: {} }),
    getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-123', email: 'test@example.com' } } }),
    onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
  },
  from: vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: [] }),
      single: vi.fn().mockResolvedValue({ data: null }),
    }),
    insert: vi.fn().mockResolvedValue({ data: {} }),
    update: vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: {} }),
    }),
    delete: vi.fn().mockReturnValue({
      eq: vi.fn().mockResolvedValue({ data: {} }),
    }),
  }),
});

/**
 * Mock LiveKit client
 */
export const createMockLiveKitClient = () => ({
  connect: vi.fn().mockResolvedValue({
    localParticipant: {
      identity: 'test-user',
      videoTrackSubscriptions: new Map(),
      audioTrackSubscriptions: new Map(),
      screenShareTrackSubscriptions: new Map(),
    },
    participants: new Map(),
    on: vi.fn(),
    off: vi.fn(),
    disconnect: vi.fn().mockResolvedValue(undefined),
  }),
  getAccessToken: vi.fn().mockResolvedValue('mock-token'),
});

/**
 * Mock user data
 */
export const mockUsers = {
  devotee: {
    id: 'devotee-123',
    email: 'devotee@example.com',
    role: 'seeker',
    full_name: 'Test Devotee',
    profile_image_url: 'https://example.com/devotee.jpg',
    bio: 'Test devotee bio',
  },
  swami: {
    id: 'swami-123',
    email: 'swami@example.com',
    role: 'swamiji',
    full_name: 'Test Swami',
    profile_image_url: 'https://example.com/swami.jpg',
    bio: 'Test swami bio',
    matta: 'Test Matta',
  },
  orgAdmin: {
    id: 'admin-123',
    email: 'admin@example.com',
    role: 'organization_admin',
    full_name: 'Test Admin',
    profile_image_url: 'https://example.com/admin.jpg',
    bio: 'Test admin bio',
    organization_id: 'org-123',
  },
  facilitator: {
    id: 'facilitator-123',
    email: 'facilitator@example.com',
    role: 'facilitator',
    full_name: 'Test Facilitator',
    profile_image_url: 'https://example.com/facilitator.jpg',
    bio: 'Test facilitator bio',
  },
};

/**
 * Mock session data
 */
export const mockSessions = {
  private: {
    id: 'session-123',
    room_id: 'room-123',
    host_id: 'swami-123',
    participant_id: 'devotee-123',
    status: 'active',
    started_at: new Date().toISOString(),
    ended_at: null,
  },
  event: {
    id: 'event-session-123',
    room_id: 'room-event-123',
    event_id: 'event-123',
    host_id: 'swami-123',
    status: 'active',
    started_at: new Date().toISOString(),
    ended_at: null,
  },
};

/**
 * Mock organization data
 */
export const mockOrganizations = {
  default: {
    id: 'org-123',
    name: 'Test Organization',
    description: 'Test organization description',
    logo_url: 'https://example.com/logo.jpg',
    created_by: 'admin-123',
    created_at: new Date().toISOString(),
  },
};

/**
 * Mock event data
 */
export const mockEvents = {
  upcoming: {
    id: 'event-123',
    title: 'Test Event',
    description: 'Test event description',
    scheduled_date: new Date(Date.now() + 86400000).toISOString(),
    duration_minutes: 60,
    room_id: 'room-event-123',
    organization_id: 'org-123',
    host_id: 'swami-123',
    capacity: 100,
    registered_count: 0,
    is_private: false,
  },
  past: {
    id: 'event-124',
    title: 'Past Event',
    description: 'Past event description',
    scheduled_date: new Date(Date.now() - 86400000).toISOString(),
    duration_minutes: 60,
    room_id: 'room-event-124',
    organization_id: 'org-123',
    host_id: 'swami-123',
    capacity: 100,
    registered_count: 50,
    is_private: false,
  },
};

/**
 * Test helper: Wait for condition to be true
 */
export const waitFor = async (
  condition: () => boolean,
  timeout = 5000,
  interval = 100
) => {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeout) {
      throw new Error('waitFor timeout');
    }
    await new Promise(resolve => setTimeout(resolve, interval));
  }
};

/**
 * Test helper: Create mock response
 */
export const createMockResponse = (data: unknown, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: vi.fn().mockResolvedValue(data),
  text: vi.fn().mockResolvedValue(JSON.stringify(data)),
  blob: vi.fn().mockResolvedValue(new Blob()),
});

/**
 * Test helper: Mock fetch
 */
export const mockFetch = (responses: Record<string, unknown> = {}) => {
  return vi.fn().mockImplementation((url: string) => {
    const response = (responses as Record<string, unknown>)[url] || { success: true };
    return Promise.resolve(createMockResponse(response));
  });
};
