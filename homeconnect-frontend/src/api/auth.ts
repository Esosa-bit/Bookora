import { z } from 'zod';
import { apiClient, ensureCsrfToken, setAuthTokens } from './client';
import { sessionSchema, userSchema, type RegisterPayload, type User } from '@/schemas/auth';

async function startSession(path: string, body: unknown): Promise<User> {
  const response = await apiClient.post(path, body);
  const session = sessionSchema.parse(response.data.data);
  setAuthTokens({ accessToken: session.accessToken, csrfToken: session.csrfToken });
  return session.user;
}

export const loginRequest = (input: { email: string; password: string }) =>
  startSession('/auth/login', input);

export const registerRequest = (input: RegisterPayload) => startSession('/auth/register', input);

export async function logoutRequest(): Promise<void> {
  try {
    const csrf = await ensureCsrfToken();
    await apiClient.post('/auth/logout', null, { headers: { 'X-CSRF-Token': csrf } });
  } finally {
    setAuthTokens({ accessToken: null, csrfToken: null });
  }
}

export async function fetchMe(): Promise<User> {
  const response = await apiClient.get('/auth/me');
  return z.object({ user: userSchema }).parse(response.data.data).user;
}

export async function verifyEmailRequest(token: string): Promise<void> {
  await apiClient.post('/auth/verify-email', { token });
}

export async function resendVerificationRequest(): Promise<void> {
  await apiClient.post('/auth/resend-verification');
}

export async function forgotPasswordRequest(email: string): Promise<void> {
  await apiClient.post('/auth/forgot-password', { email });
}

export async function resetPasswordRequest(input: { token: string; password: string }): Promise<void> {
  await apiClient.post('/auth/reset-password', input);
}