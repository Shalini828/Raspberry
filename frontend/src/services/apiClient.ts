import { apiSession } from '@/services/api/session';

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  mode: (import.meta.env.VITE_APP_MODE as 'mock' | 'api') || 'mock',
  timeoutMs: 12000,
};

/** True when the app talks to the FastAPI backend instead of the local demo data. */
export const isApiMode = (): boolean => API_CONFIG.mode === 'api';

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errorCode?: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    statusCode = 500,
    errorCode?: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.fieldErrors = fieldErrors;
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return new ApiError('Request timed out. Please try again.', 408, 'REQUEST_TIMEOUT');
    }
    if (error instanceof TypeError) {
      return new ApiError(
        'Cannot reach the Campus Pantry server. Check that the backend is running.',
        0,
        'NETWORK_ERROR'
      );
    }
    return new ApiError(error.message, 500, 'UNKNOWN_ERROR');
  }
  return new ApiError('An unexpected network error occurred.', 500, 'UNKNOWN_ERROR');
}

type FastApiValidationItem = { loc?: (string | number)[]; msg?: string };

/** FastAPI sends `detail` as a string (HTTPException) or a list (422 validation errors). */
function messageFromBody(body: unknown, status: number): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string' && detail) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return (detail as FastApiValidationItem[])
      .map((item) => {
        const field = item.loc && item.loc.length > 1 ? String(item.loc[item.loc.length - 1]) : '';
        const msg = (item.msg || 'is invalid').replace(/^Value error, /, '');
        return field ? `${field}: ${msg}` : msg;
      })
      .join('; ');
  }
  return `Request failed with HTTP ${status}`;
}

function fieldErrorsFromBody(body: unknown): Record<string, string> | undefined {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (!Array.isArray(detail)) return undefined;
  const errors: Record<string, string> = {};
  for (const item of detail as FastApiValidationItem[]) {
    const field = item.loc?.length ? String(item.loc[item.loc.length - 1]) : '';
    if (field && item.msg) errors[field] = item.msg.replace(/^Value error, /, '');
  }
  return Object.keys(errors).length ? errors : undefined;
}

async function errorFromResponse(response: Response, hasToken: boolean): Promise<ApiError> {
  const text = await response.text().catch(() => '');
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { detail: text };
  }
  if (response.status === 401 && hasToken) apiSession.notifyUnauthorized();
  return new ApiError(
    messageFromBody(body, response.status),
    response.status,
    undefined,
    fieldErrorsFromBody(body)
  );
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = apiSession.getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);
  const abortFromCaller = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener('abort', abortFromCaller, { once: true });

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = new Headers(options.headers);
  if (isFormData) {
    headers.delete('Content-Type');
  } else if (options.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw await errorFromResponse(response, Boolean(token));
    }

    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  } catch (err) {
    throw normalizeApiError(err);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

/** Authenticated binary response helper for endpoints that cannot be loaded with an <img> URL. */
export async function apiRequestBlob(
  endpoint: string,
  options: RequestInit = {}
): Promise<Blob> {
  const token = apiSession.getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);
  const abortFromCaller = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener('abort', abortFromCaller, { once: true });

  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    if (!response.ok) throw await errorFromResponse(response, Boolean(token));
    return await response.blob();
  } catch (err) {
    throw normalizeApiError(err);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

/** JSON helpers so callers don't repeat method/body boilerplate. */
export const api = {
  get: <T>(endpoint: string) => apiRequest<T>(endpoint),
  post: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(endpoint, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(endpoint: string, body: unknown) =>
    apiRequest<T>(endpoint, { method: 'PATCH', body: JSON.stringify(body) }),
  put: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>(endpoint, { method: 'PUT', body: body === undefined ? undefined : JSON.stringify(body) }),
  delete: <T>(endpoint: string) => apiRequest<T>(endpoint, { method: 'DELETE' }),
};
