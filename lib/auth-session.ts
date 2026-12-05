export const AUTH_COOKIE_NAME = "forum_alumni_session";
export const AUTH_COOKIE_VALUE = "active";

export function setClientSession(rememberMe: boolean) {
  const maxAge = rememberMe ? `; Max-Age=${60 * 60 * 24 * 30}` : "";
  document.cookie = `${AUTH_COOKIE_NAME}=${AUTH_COOKIE_VALUE}; Path=/; SameSite=Lax${maxAge}`;
}

export function clearClientSession() {
  document.cookie = `${AUTH_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}
