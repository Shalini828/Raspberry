/**
 * Access token for API mode, kept in memory only (never localStorage/sessionStorage),
 * as BACKEND_INTEGRATION.md asks. A page reload therefore signs the user out.
 */
let accessToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const apiSession = {
  getToken(): string | null {
    return accessToken;
  },

  setToken(token: string | null): void {
    accessToken = token;
  },

  clear(): void {
    accessToken = null;
  },

  /** Called when the backend answers 401 (token missing or expired). */
  setUnauthorizedHandler(handler: (() => void) | null): void {
    onUnauthorized = handler;
  },

  notifyUnauthorized(): void {
    onUnauthorized?.();
  },
};
