/** Shared auth session keys and JWT refresh (single-flight). */

export const TOKEN_KEY = "access_token";
export const TOKEN_EXPIRES_AT_KEY = "access_token_expires_at";
export const ROLE_KEY = "user_role";
export const USER_KEY = "auth_user";

export type AuthSessionUser = {
  id: number;
  name: string;
  email: string;
  role?: string;
  display_name?: string | null;
  can_edit_appointments?: boolean;
  can_cancel_appointments?: boolean;
  is_active?: boolean;
};

export type AuthTokenPayload = {
  access_token: string;
  expires_in?: number;
  expires_at?: string;
  role?: string;
  user?: AuthSessionUser;
};

const REFRESH_SKEW_MS = 120_000;

let refreshInFlight: Promise<boolean> | null = null;

const decodeJwtExpMs = (token: string): number | null => {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
    const payload = JSON.parse(atob(padded)) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
};

export const getStoredAccessToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
};

export const getTokenExpiresAtMs = (): number | null => {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem(TOKEN_EXPIRES_AT_KEY);
  if (stored) {
    const n = Number(stored);
    if (Number.isFinite(n) && n > 0) return n;
  }
  const token = getStoredAccessToken();
  if (!token) return null;
  return decodeJwtExpMs(token);
};

export const isAccessTokenExpiringSoon = (skewMs = REFRESH_SKEW_MS): boolean => {
  const expiresAt = getTokenExpiresAtMs();
  if (expiresAt == null) {
    // No exp claim/metadata — do not spam refresh; rely on 401 retry.
    return false;
  }
  return Date.now() >= expiresAt - skewMs;
};

export const persistAuthSession = (payload: AuthTokenPayload): void => {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, payload.access_token);

  let expiresAtMs: number | null = null;
  if (payload.expires_at) {
    const parsed = Date.parse(payload.expires_at);
    if (Number.isFinite(parsed)) expiresAtMs = parsed;
  }
  if (expiresAtMs == null && typeof payload.expires_in === "number" && payload.expires_in > 0) {
    expiresAtMs = Date.now() + payload.expires_in * 1000;
  }
  if (expiresAtMs == null) {
    expiresAtMs = decodeJwtExpMs(payload.access_token);
  }
  if (expiresAtMs != null) {
    localStorage.setItem(TOKEN_EXPIRES_AT_KEY, String(expiresAtMs));
  }

  const nextRole = payload.role || payload.user?.role || null;
  if (nextRole) {
    localStorage.setItem(ROLE_KEY, nextRole);
  }
  if (payload.user) {
    localStorage.setItem(USER_KEY, JSON.stringify(payload.user));
    if (!nextRole && payload.user.role) {
      localStorage.setItem(ROLE_KEY, payload.user.role);
    }
  }
};

export const clearAuthStorage = (): void => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_EXPIRES_AT_KEY);
  localStorage.removeItem(ROLE_KEY);
  localStorage.removeItem(USER_KEY);
};

/**
 * Refresh access token. Concurrent callers share one in-flight request.
 * Returns true when a fresh token was stored.
 */
export const refreshAccessToken = async (): Promise<boolean> => {
  if (typeof window === "undefined") return false;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const token = getStoredAccessToken();
    if (!token) {
      clearAuthStorage();
      return false;
    }

    try {
      const config = useRuntimeConfig();
      const apiBase = config.public.apiBase as string;
      const response = await fetch(`${apiBase}/refresh`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        clearAuthStorage();
        return false;
      }

      const data = (await response.json()) as AuthTokenPayload;
      if (!data?.access_token) {
        clearAuthStorage();
        return false;
      }

      persistAuthSession(data);
      return true;
    } catch {
      // Network blip — keep existing token; caller may retry later.
      return false;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
};

/** Ensure token is present and not near expiry; refresh when needed. */
export const ensureFreshAccessToken = async (): Promise<boolean> => {
  const token = getStoredAccessToken();
  if (!token) return false;
  if (!isAccessTokenExpiringSoon()) return true;

  const refreshed = await refreshAccessToken();
  if (refreshed) return true;

  // Network error during refresh: keep going if the current token is still usable.
  const expiresAt = getTokenExpiresAtMs();
  if (expiresAt != null && Date.now() < expiresAt) {
    return true;
  }

  return !!getStoredAccessToken();
};
