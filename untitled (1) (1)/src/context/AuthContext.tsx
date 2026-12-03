import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface AdminUser {
  id: number;
  email: string;
  name: string;
  role: 'admin';
}

interface AuthContextValue {
  token: string | null;
  user: AdminUser | null;
  needsSetup: boolean;
  usesEnvPasscode: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  setupAdmin: (name: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  refreshAuthStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Held strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [usesEnvPasscode, setUsesEnvPasscode] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshAuthStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch('/api/auth/status', { headers });
      if (res.ok) {
        const data = (await res.json()) as {
          needsSetup: boolean;
          usesEnvPasscode: boolean;
          authenticated: boolean;
          user: AdminUser | null;
        };
        setNeedsSetup(data.needsSetup);
        setUsesEnvPasscode(data.usesEnvPasscode);
        if (!data.authenticated && token) {
          setToken(null);
          setUser(null);
        } else if (data.authenticated && data.user) {
          setUser(data.user);
        }
      }
    } catch {
      // ignore network error during initial status probe
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  const login = async (email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { token?: string; user?: AdminUser; error?: string };
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'Authentication failed.' };
      }
      setToken(data.token);
      setUser(data.user);
      setNeedsSetup(false);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach authentication service.' };
    }
  };

  const setupAdmin = async (name: string, email: string, password: string) => {
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json()) as { token?: string; user?: AdminUser; error?: string };
      if (!res.ok || !data.token || !data.user) {
        return { ok: false, error: data.error || 'Setup failed.' };
      }
      setToken(data.token);
      setUser(data.user);
      setNeedsSetup(false);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to complete administrator setup.' };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(input, { ...init, headers });
      if (res.status === 401) {
        setToken(null);
        setUser(null);
      }
      return res;
    },
    [token]
  );

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        needsSetup,
        usesEnvPasscode,
        loading,
        login,
        setupAdmin,
        logout,
        authFetch,
        refreshAuthStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
