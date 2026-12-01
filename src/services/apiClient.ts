import { ApiErrorPayload } from '@/types';

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  mode: (import.meta.env.VITE_APP_MODE as 'mock' | 'api') || 'mock',
  timeoutMs: 12000,
};

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errorCode?: string;

  constructor(message: string, statusCode = 500, errorCode?: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
  }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return new ApiError('Request timed out. Please try again.', 408, 'REQUEST_TIMEOUT');
    }
    return new ApiError(error.message, 500, 'UNKNOWN_ERROR');
  }
  return new ApiError('An unexpected network error occurred.', 500, 'UNKNOWN_ERROR');
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = sessionStorage.getItem('scp_auth_token');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);
  const abortFromCaller = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener('abort', abortFromCaller, { once: true });

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  try {
    const response = await fetch(`${API_CONFIG.baseUrl}${endpoint}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      let payload: Partial<ApiErrorPayload> = {};
      try {
        payload = (await response.json()) as Partial<ApiErrorPayload>;
      } catch {
        const text = await response.text().catch(() => '');
        payload = { detail: text || `HTTP ${response.status}` };
      }
      throw new ApiError(
        payload.detail || `Request failed with HTTP ${response.status}`,
        response.status,
        payload.errorCode
      );
    }

    return (await response.json()) as T;
  } catch (err) {
    throw normalizeApiError(err);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}
