'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { fetchAuthMode, fetchCurrentUser, login, logout } from '@/services/auth';
import type { User } from '@/services/auth';
import { clearExplorerTabs } from '@/components/explorer/tabs/ExplorerTabsProvider';
import { clearSqlDrafts } from '@/components/query/useSqlDraft';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isLocal: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLocal, setIsLocal] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setUser(await fetchCurrentUser());
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    const resolveMode = fetchAuthMode()
      .then((mode) => setIsLocal(mode === 'local'))
      .catch(() => setIsLocal(false));
    Promise.all([refresh(), resolveMode]).finally(() => setLoading(false));
  }, [refresh]);

  const signIn = useCallback(async (email: string, password: string) => {
    setUser(await login(email, password));
  }, []);

  const signOut = useCallback(async () => {
    await logout();
    clearSqlDrafts();
    clearExplorerTabs();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, isLocal, signIn, signOut, refresh }),
    [user, loading, isLocal, signIn, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return context;
}
