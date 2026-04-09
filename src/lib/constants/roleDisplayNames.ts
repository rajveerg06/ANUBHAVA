/**
 * Role Display Names
 * Maps internal role values to user-facing display names
 */

export const ROLE_DISPLAY_NAMES: Record<string, string> = {
  facilitator: 'Super Admin',
  organization_admin: 'Organization Admin',
  swamiji: 'Swamiji',
  speaker: 'Speaker',
  seeker: 'Seeker',
};

/**
 * Get display name for a role
 * @param role - The internal role value
 * @returns The user-facing display name
 */
export function getRoleDisplayName(role: string): string {
  return ROLE_DISPLAY_NAMES[role] || role;
}

/**
 * Get plural form of role name for UI
 */
export function getRolePluralName(role: string): string {
  const singular = getRoleDisplayName(role);
  const pluralMap: Record<string, string> = {
    'Super Admin': 'Super Admins',
    'Organization Admin': 'Organization Admins',
    'Swamiji': 'Swamijis',
    'Speaker': 'Speakers',
    'Seeker': 'Seekers',
  };
  return pluralMap[singular] || `${singular}s`;
}

/**
 * Get icon/emoji for a role
 * @param role - The internal role value or participant metadata
 * @param isSwamji - Optional flag to distinguish between swamji and regular participant
 * @returns The emoji icon for the role
 */
export function getRoleIcon(role?: string, isSwamji?: boolean): string {
  if (isSwamji === true) {
    return '🎤'; // Microphone for Swamiji/Host
  }
  if (isSwamji === false) {
    return '👤'; // Person for seeker/participant
  }
  
  // Default to role-based icons
  switch (role) {
    case 'swamiji':
    case 'speaker':
    case 'host':
      return '🎤'; // Microphone for speakers
    case 'organization_admin':
    case 'org_admin':
      return '👑'; // Crown for organization admins
    case 'facilitator':
      return '🤝'; // Handshake for facilitators
    case 'cohost':
      return '🎙️'; // Microphone 2 for cohosts
    case 'seeker':
    case 'participant':
    case 'devotee':
    default:
      return '👤'; // Person for seekers/participants
  }
}
