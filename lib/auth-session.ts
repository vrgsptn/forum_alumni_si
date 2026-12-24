export const AUTH_COOKIE_NAME = "forum_alumni_session";
export const REFRESH_COOKIE_NAME = "forum_alumni_refresh";

/**
 * Derives up to two uppercase initials from a user's full name.
 */
export function getInitials(fullName?: string | null): string {
  if (!fullName) return "SI";
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SI";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Best-effort client cleanup for non-HttpOnly session cookies; real session
 * invalidation is performed on the server via POST /api/auth/logout.
 */
export function clearClientSessionCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
  document.cookie = `${REFRESH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}
