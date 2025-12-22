/**
 * Anonymous User Management Utilities
 * Handles UUID generation and localStorage persistence for anonymous users
 */

const ANONYMOUS_USER_KEY = 'compliance_checker_anonymous_user_id';

/**
 * Generate a UUID v4
 */
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

/**
 * Get or create anonymous user ID
 * Returns existing ID from localStorage or generates a new one
 */
export function getAnonymousUserId(): string {
  if (typeof window === 'undefined') {
    // Server-side rendering - return a temporary ID
    return generateUUID();
  }

  try {
    let anonymousUserId = localStorage.getItem(ANONYMOUS_USER_KEY);
    
    if (!anonymousUserId) {
      anonymousUserId = generateUUID();
      localStorage.setItem(ANONYMOUS_USER_KEY, anonymousUserId);
    }
    
    return anonymousUserId;
  } catch (error) {
    // Fallback if localStorage is not available (private browsing, etc.)
    console.warn('localStorage not available, using session-only anonymous ID');
    return generateUUID();
  }
}

/**
 * Clear anonymous user ID (useful for testing or reset functionality)
 */
export function clearAnonymousUserId(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(ANONYMOUS_USER_KEY);
    } catch (error) {
      console.warn('Could not clear anonymous user ID from localStorage');
    }
  }
}

/**
 * Check if user has an existing anonymous ID
 */
export function hasAnonymousUserId(): boolean {
  if (typeof window === 'undefined') return false;
  
  try {
    return localStorage.getItem(ANONYMOUS_USER_KEY) !== null;
  } catch (error) {
    return false;
  }
}

/**
 * Get user type for analytics/display purposes
 */
export function getUserType(): 'authenticated' | 'anonymous' | 'unknown' {
  // You can extend this to check for authenticated users
  // For now, we'll assume all users are anonymous
  if (hasAnonymousUserId()) {
    return 'anonymous';
  }
  return 'unknown';
}