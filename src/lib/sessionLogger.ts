import { supabase } from '@/integrations/supabase/client';

export type LogType = 'error' | 'warning' | 'info' | 'connection_issue' | 'quality_issue';
export type LogSeverity = 'low' | 'medium' | 'high' | 'critical';

interface SessionLogParams {
  sessionRequestId: string;
  logType: LogType;
  severity: LogSeverity;
  message: string;
  metadata?: Record<string, unknown>;
}

/**
 * Log an event or error for a session
 */
export async function logSessionEvent({
  sessionRequestId,
  logType,
  severity,
  message,
  metadata
}: SessionLogParams) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    // Cast to bypass strict type checking - the table schema matches
    const insertData = {
      session_id: sessionRequestId,
      log_type: logType,
      severity,
      message,
      user_id: user?.id || null,
      metadata: metadata || null
    } as any;
    
    const { error } = await supabase
      .from('session_logs')
      .insert(insertData);

    if (error) {
      console.error('Failed to log session event:', error);
      return { success: false, error };
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to log session event:', error);
    return { success: false, error };
  }
}

/**
 * Log a connection issue
 */
export async function logConnectionIssue(
  sessionRequestId: string,
  message: string,
  metadata?: Record<string, unknown>
) {
  return logSessionEvent({
    sessionRequestId,
    logType: 'connection_issue',
    severity: 'high',
    message,
    metadata
  });
}

/**
 * Log a quality issue
 */
export async function logQualityIssue(
  sessionRequestId: string,
  message: string,
  severity: LogSeverity = 'medium',
  metadata?: Record<string, unknown>
) {
  return logSessionEvent({
    sessionRequestId,
    logType: 'quality_issue',
    severity,
    message,
    metadata
  });
}

/**
 * Log an error
 */
export async function logSessionError(
  sessionRequestId: string,
  message: string,
  severity: LogSeverity = 'high',
  metadata?: Record<string, unknown>
) {
  return logSessionEvent({
    sessionRequestId,
    logType: 'error',
    severity,
    message,
    metadata
  });
}

/**
 * Log a warning
 */
export async function logSessionWarning(
  sessionRequestId: string,
  message: string,
  metadata?: Record<string, unknown>
) {
  return logSessionEvent({
    sessionRequestId,
    logType: 'warning',
    severity: 'medium',
    message,
    metadata
  });
}

/**
 * Log an info message
 */
export async function logSessionInfo(
  sessionRequestId: string,
  message: string,
  metadata?: Record<string, unknown>
) {
  return logSessionEvent({
    sessionRequestId,
    logType: 'info',
    severity: 'low',
    message,
    metadata
  });
}
