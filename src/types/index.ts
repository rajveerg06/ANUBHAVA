// Shared type definitions for the application

export interface BaseEvent {
  id: string;
  title: string;
  description?: string;
  start_datetime: string;
  end_datetime: string;
  created_by: string;
  created_at?: string;
  updated_at?: string;
}

export interface GroupEvent extends BaseEvent {
  event_type: 'workshop' | 'satsang' | 'meditation' | 'ceremony' | 'lecture' | 'retreat' | 'other';
  livekit_room_id: string | null;
  is_private: boolean;
  is_virtual: boolean;
  location?: string;
  registration_required: boolean;
  max_attendees?: number;
  organization_id?: string;
}

export interface PrivateSession extends BaseEvent {
  event_type: 'private_session';
  status: 'pending' | 'accepted' | 'rejected' | 'scheduled' | 'active' | 'completed' | 'cancelled';
  seeker_id: string;
  swami_id: string;
  duration_minutes: number;
  livekit_room_id?: string;
  preferred_datetime?: string;
  scheduled_at?: string;
}

export type Event = GroupEvent | PrivateSession;

export interface EventWithRegistration extends GroupEvent {
  registered_by_current_user: boolean;
  registration_count: number;
  registrations?: Array<{ count: number }>;
  organization?: { name: string };
  created_by_user?: { full_name: string; user_id: string };
}

export interface EventRegistration {
  id: string;
  event_id: string;
  user_id: string;
  registered_at: string;
}

export interface UserProfile {
  user_id: string;
  full_name: string;
  email?: string;
  avatar_url?: string;
  organization_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface UserRole {
  user_id: string;
  role: 'seeker' | 'facilitator' | 'organization_admin' | 'swamiji' | 'speaker';
  assigned_at?: string;
}

export interface Organization {
  id: string;
  name: string;
  description?: string;
  website?: string;
  created_by: string;
  created_at?: string;
  approved?: boolean;
}

export interface Question {
  id: string;
  user_id: string;
  question_text: string;
  status: 'pending' | 'answered' | 'rejected';
  created_at: string;
  answered_at?: string;
  answer_text?: string;
  answered_by?: string;
}

export interface ChatMessage {
  sender: string;
  text: string;
  timestamp: number;
  isSelf: boolean;
}

export interface SessionState {
  sessionId: string;
  messages: ChatMessage[];
  timestamp: number;
}

// Utility types
export interface TimeRange {
  start: Date;
  end: Date;
}

export interface EventFilters {
  eventType?: string[];
  dateRange?: TimeRange;
  organization?: string;
  registrationRequired?: boolean;
}

export interface DashboardStats {
  activeSessions: number;
  activeParticipants: number;
  questionsAnswered: number;
}

export interface NotificationData {
  id: string;
  type: 'event' | 'question' | 'session' | 'message';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  action_url?: string;
}
