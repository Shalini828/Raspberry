// ---------- Config ----------

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  mode: import.meta.env.VITE_APP_MODE || 'mock',
  timeoutMs: 12_000,
} as const;

// ---------- Errors ----------

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errorCode?: string;
  /** Per-field messages from FastAPI 422s, e.g. { email: "value is not a valid email" } */
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, statusCode = 500, errorCode?: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.fieldErrors = fieldErrors;
  }
}

type FastApiValidationItem = { loc?: (string | number)[]; msg?: string };

/** FastAPI sends `detail` as a string (HTTPException) or an array (422 validation). */
function parseErrorBody(body: unknown, status: number): ApiError {
  const detail = (body as { detail?: unknown } | null)?.detail;

  if (typeof detail === 'string') {
    return new ApiError(detail, status);
  }

  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail as FastApiValidationItem[]) {
      // loc looks like ["body", "email"]; the last part is the field name
      const field = String(item.loc?.[item.loc.length - 1] ?? 'form');
      fieldErrors[field] = item.msg ?? 'Invalid value';
    }
    const first = Object.values(fieldErrors)[0] ?? 'Please check the form';
    return new ApiError(first, status, 'VALIDATION_ERROR', fieldErrors);
  }

  return new ApiError(`Request failed (HTTP ${status})`, status);
}

// ---------- Auth token ----------
// sessionStorage: survives a page refresh, cleared when the tab closes.
// Prototype compromise: production should use an HttpOnly refresh cookie.

const TOKEN_KEY = 'scp_auth_token';

export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

// The session store registers a handler here, instead of this file importing the
// store. That avoids a circular import (store -> api -> store).
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

// ---------- Request ----------

type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;                       // plain object -> JSON, FormData -> multipart
  query?: Record<string, QueryValue>;   // skips undefined/null/'' values
  headers?: Record<string, string>;
  signal?: AbortSignal;                 // React Query passes this to cancel stale requests
}

function buildUrl(endpoint: string, query?: RequestOptions['query']): string {
  const url = new URL(API_CONFIG.baseUrl + endpoint);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

export async function apiRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, headers = {}, signal } = options;

  const isFormData = body instanceof FormData;
  const token = tokenStore.get();

  const finalHeaders: Record<string, string> = {
    Accept: 'application/json',
    // For FormData, leave Content-Type unset: the browser adds the multipart boundary itself
    ...(body !== undefined && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  };

  // Abort on timeout OR when the caller (React Query) cancels
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), API_CONFIG.timeoutMs);
  const forwardAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', forwardAbort, { once: true });

  let response: Response;
  try {
    response = await fetch(buildUrl(endpoint, query), {
      method,
      headers: finalHeaders,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.reason instanceof DOMException && controller.signal.reason.name === 'TimeoutError') {
      throw new ApiError('The server took too long to respond. Please try again.', 408, 'TIMEOUT');
    }
    if (signal?.aborted) throw err; // cancelled on purpose: let React Query handle it
    throw new ApiError('Cannot reach the server. Check your internet connection.', 0, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }

  if (response.status === 401 && token) {
    // token expired or revoked -> log the user out everywhere
    tokenStore.clear();
    onUnauthorized?.();
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    throw parseErrorBody(errorBody, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

// ---------- Shorthands ----------

export const api = {
  get: <T>(url: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(url, { ...opts, method: 'GET' }),
  post: <T>(url: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(url, { ...opts, method: 'POST', body }),
  patch: <T>(url: string, body?: unknown, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(url, { ...opts, method: 'PATCH', body }),
  delete: <T>(url: string, opts?: Omit<RequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(url, { ...opts, method: 'DELETE' }),
};