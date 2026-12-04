import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { fetchMe, loginRequest, logoutRequest, registerRequest } from '@/api/auth';
import { refreshSession, setAuthFailureHandler } from '@/api/client';
import type { User } from '@/schemas/auth';
import { AuthContext, type AuthContextValue } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // On app start: try to restore the session from the refresh cookie.
  useEffect(() => {
    let cancelled = false;
    setAuthFailureHandler(() => {
      setUser(null);
      queryClient.clear();
    });

    refreshSession()
      .then((session) => {
        if (!cancelled) setUser(session.user);
      })
      .catch(() => {
        /* not logged in */
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  const login = useCallback<AuthContextValue['login']>(async (input) => {
    const loggedIn = await loginRequest(input);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const signup = useCallback<AuthContextValue['signup']>(async (input) => {
    const created = await registerRequest(input);
    setUser(created);
    return created;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const reloadUser = useCallback(async () => {
    setUser(await fetchMe());
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, login, signup, logout, reloadUser }),
    [user, isLoading, login, signup, logout, reloadUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}