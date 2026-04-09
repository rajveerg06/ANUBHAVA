export const DASHBOARD_VIEWS = {
  DEVOTEE: {
    DASHBOARD: 'dashboard',
    LIVE_SESSION: 'live-session',
    AI_GUIDANCE: 'ai-guidance',
    ORGANIZATIONS: 'organizations',
    COMMUNITY_HUB: 'community-hub',
    LIVE_HUB: 'live-hub',
    CALENDAR: 'calendar',
  } as const,
  SWAMI: {
    DASHBOARD: 'dashboard',
    SCHEDULE_SESSION: 'schedule-session',
    MY_SESSIONS: 'my-sessions',
    EVENT_MANAGEMENT: 'event-management',
    AI_ASSISTANT: 'ai-assistant',
    QUESTIONS: 'questions',
    SESSION_REQUESTS: 'session-requests',
    ORGANIZATIONS: 'organizations',
  } as const,
  FACILITATOR: {
    DASHBOARD: 'dashboard',
    EVENTS: 'events',
    USERS: 'users',
    ANALYTICS: 'analytics',
    ORGANIZATIONS: 'organizations',
    SESSIONS: 'sessions',
    SETTINGS: 'settings',
  } as const,
  ORGANIZATION_ADMIN: {
    DASHBOARD: 'dashboard',
    EVENTS: 'events',
    MEMBERS: 'members',
    ANALYTICS: 'analytics',
    SETTINGS: 'settings',
    PROFILE: 'profile',
    SESSIONS: 'sessions',
    QUESTIONS: 'questions',
    QUESTION_MANAGEMENT: 'question-management',
  } as const,
};

export type DevoteeView = typeof DASHBOARD_VIEWS.DEVOTEE[keyof typeof DASHBOARD_VIEWS.DEVOTEE];
export type SwamiView = typeof DASHBOARD_VIEWS.SWAMI[keyof typeof DASHBOARD_VIEWS.SWAMI];
export type FacilitatorView = typeof DASHBOARD_VIEWS.FACILITATOR[keyof typeof DASHBOARD_VIEWS.FACILITATOR];
export type OrganizationAdminView = typeof DASHBOARD_VIEWS.ORGANIZATION_ADMIN[keyof typeof DASHBOARD_VIEWS.ORGANIZATION_ADMIN];