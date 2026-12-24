'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ApiError,
  clearAccessToken,
  hasSession,
  readSession,
  SESSION_KEY,
  getSessionExpiryMs,
  getStoredUserRaw,
  setAccessToken,
  setStoredUserRaw,
} from '@/lib/api-client';
import { authService } from '@/services/auth.service';
import type { AuthUser } from '@/types/api.types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isRefreshingProfile: boolean;
  hasConnectionError: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<AuthUser | null>;
  updateLocalUser: (next: AuthUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshingProfile, setIsRefreshingProfile] = useState(false);
  const [hasConnectionError, setHasConnectionError] = useState(false);

  const persistUser = useCallback((next: AuthUser | null) => {
    setUser(next);
    if (next) {
      setStoredUserRaw(JSON.stringify(next));
    }
  }, []);

  const handleProfileError = useCallback((error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      clearAccessToken();
      setUser(null);
      setHasConnectionError(false);
      return;
    }

    if (
      error instanceof ApiError &&
      (error.status === 0 || error.status >= 500 || error.errorCode === 'NETWORK_ERROR')
    ) {
      setHasConnectionError(true);
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<AuthUser | null> => {
    const token = hasSession();
    if (!token) {
      setUser(null);
      setHasConnectionError(false);
      return null;
    }
    setIsRefreshingProfile(true);
    try {
      const fresh = await authService.me();
      persistUser(fresh);
      setHasConnectionError(false);
      return fresh;
    } catch (error) {
      handleProfileError(error);
      return null;
    } finally {
      setIsRefreshingProfile(false);
    }
  }, [handleProfileError, persistUser]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const token = hasSession();
      if (!token) {
        setIsLoading(false);
        return;
      }

      const cached = getStoredUserRaw();
      if (cached) {
        try {
          setUser(JSON.parse(cached) as AuthUser);
        } catch {
          // ignore invalid cached JSON
        }
      }

      authService
        .me()
        .then((fresh) => {
          persistUser(fresh);
          setHasConnectionError(false);
        })
        .catch(handleProfileError)
        .finally(() => {
          setIsLoading(false);
        });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [handleProfileError, persistUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearAccessToken();
      setUser(null);
      setHasConnectionError(false);
      router.replace('/login');
    };
    const handleMustChange = () => {
      router.replace('/change-password');
    };

    window.addEventListener('lms:unauthorized', handleUnauthorized);
    window.addEventListener('lms:must-change-password', handleMustChange);
    return () => {
      window.removeEventListener('lms:unauthorized', handleUnauthorized);
      window.removeEventListener('lms:must-change-password', handleMustChange);
    };
  }, [router]);

  useEffect(() => {
    if (!user) return;
    const sid = readSession()?.id;
    let timer: number;

    function checkDeadline() {
      window.clearTimeout(timer);
      if (readSession()?.id !== sid || !hasSession()) {
        window.dispatchEvent(new Event('lms:unauthorized'));
        return false;
      }
      const expiry = getSessionExpiryMs();
      if (expiry !== null)
        timer = window.setTimeout(checkDeadline, Math.max(0, expiry - Date.now()));
      return true;
    }
    function onStorage(event: StorageEvent) {
      if (event.key === SESSION_KEY) checkDeadline();
    }
    function onVisibility() {
      if (document.visibilityState === 'visible') checkDeadline();
    }
    if (!checkDeadline()) return;
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', checkDeadline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', checkDeadline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthUser> => {
      const res = await authService.login(email, password);
      setAccessToken(res.accessToken, res.session);
      persistUser(res.user);
      setHasConnectionError(false);
      return res.user;
    },
    [persistUser],
  );

  const logout = useCallback(async () => {
    try {
      if (hasSession()) {
        await authService.logout();
      }
    } catch {
      // ignore logout error if token already expired
    } finally {
      clearAccessToken();
      setUser(null);
      setHasConnectionError(false);
      router.replace('/login');
    }
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isRefreshingProfile,
      hasConnectionError,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshProfile,
      updateLocalUser: persistUser,
    }),
    [
      user,
      isLoading,
      isRefreshingProfile,
      hasConnectionError,
      login,
      logout,
      refreshProfile,
      persistUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
