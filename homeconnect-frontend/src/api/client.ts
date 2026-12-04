import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { env } from '@/lib/env';
import { sessionSchema } from '@/schemas/auth';
import type { ApiErrorBody } from '@/types/api';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function normalizeError(error: AxiosError<ApiErrorBody>): ApiError {
  if (error.response) {
    const body = error.response.data?.error;
    return new ApiError(
      error.response.status,
      body?.code ?? 'UNKNOWN_ERROR',
      body?.message ?? 'Something went wrong. Please try again.',
      body?.details,
    );
  }
  if (error.request) {
    return new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection.');
  }
  return new ApiError(0, 'CLIENT_ERROR', error.message);
}

// Held in memory only (never localStorage).
let accessToken: string | null = null;
let csrfToken: string | null = null;
let onAuthFailure: (() => void) | null = null;

export function setAuthTokens(tokens: { accessToken: string | null; csrfToken: string | null }): void {
  accessToken = tokens.accessToken;
  csrfToken = tokens.csrfToken;
}
/** The current access token, for the real-time connection. Kept in memory only. */
export function getAccessToken(): string | null {
  return accessToken;
}
export function setAuthFailureHandler(handler: (() => void) | null): void {
  onAuthFailure = handler;
}

const baseConfig = { baseURL: env.VITE_API_URL, withCredentials: true, timeout: 20_000 };

export const apiClient = axios.create(baseConfig);
/** No auth interceptors: used for the refresh calls themselves to avoid loops. */
const bareClient = axios.create(baseConfig);
bareClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorBody>) => Promise.reject(normalizeError(error)),
);

export async function ensureCsrfToken(): Promise<string> {
  if (!csrfToken) {
    const response = await bareClient.get('/auth/csrf');
    csrfToken = response.data.data.csrfToken as string;
  }
  return csrfToken;
}

let refreshPromise: Promise<ReturnType<typeof sessionSchema.parse>> | null = null;

/** Single-flight: simultaneous callers share one refresh request. */
export function refreshSession() {
  refreshPromise ??= (async () => {
    const token = await ensureCsrfToken();
    const response = await bareClient.post('/auth/refresh', null, { headers: { 'X-CSRF-Token': token } });
    const session = sessionSchema.parse(response.data.data);
    setAuthTokens({ accessToken: session.accessToken, csrfToken: session.csrfToken });
    return session;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

apiClient.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };
const NO_REFRESH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/refresh',
  '/auth/csrf',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
];

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as RetriableConfig | undefined;
    const canRefresh =
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !NO_REFRESH_PATHS.some((path) => original.url?.startsWith(path));

    if (canRefresh) {
      original._retry = true;
      try {
        const session = await refreshSession();
        original.headers.Authorization = `Bearer ${session.accessToken}`;
        return await apiClient(original);
      } catch (refreshError) {
        if (!(refreshError instanceof ApiError) || refreshError.status === 401) {
          setAuthTokens({ accessToken: null, csrfToken: null });
          onAuthFailure?.();
        }
        // fall through to reject with the original error
      }
    }
    return Promise.reject(normalizeError(error));
  },
);

export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}