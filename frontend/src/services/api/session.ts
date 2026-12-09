const TOKEN_KEY = 'swiggy-campus-pantry-access-token';
let accessToken: string | null = readStoredToken();
let onUnauthorized: (() => void) | null = null;

function readStoredToken(): string | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export const apiSession = {
  getToken(): string | null {
    return accessToken;
  },

  setToken(token: string | null): void {
    accessToken = token;
    try {
      if (typeof window === 'undefined') return;
      if (token) window.sessionStorage.setItem(TOKEN_KEY, token);
      else window.sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      // The in-memory session remains usable when browser storage is unavailable.
    }
  },

  clear(): void {
    this.setToken(null);
  },

  /** Called when the backend answers 401 (token missing or expired). */
  setUnauthorizedHandler(handler: (() => void) | null): void {
    onUnauthorized = handler;
  },

  notifyUnauthorized(): void {
    onUnauthorized?.();
  },
};
