import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { SessionInfo, UserConfig } from '../types';
import { api } from '../lib/api';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'default' | 'success' | 'error';
}

interface AppContextValue {
  userConfig: UserConfig;
  session: SessionInfo | null;
  loadingAuth: boolean;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  refreshSession: () => Promise<SessionInfo | null>;
  refreshConfig: () => Promise<void>;
  notify: (text: string, type?: 'default' | 'success' | 'error') => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue>({
  userConfig: {},
  session: null,
  loadingAuth: true,
  theme: 'light',
  toggleTheme: () => {},
  refreshSession: async () => null,
  refreshConfig: async () => {},
  notify: () => {},
  toasts: [],
  dismissToast: () => {},
});

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [userConfig, setUserConfig] = useState<UserConfig>({});
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, type: 'default' | 'success' | 'error' = 'default') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2800);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      localStorage.setItem('imgbed_theme', next);
      return next;
    });
  }, []);

  const refreshConfig = useCallback(async () => {
    try {
      const cfg = await api.getUserConfig();
      setUserConfig(cfg || {});
      document.title = cfg?.siteTitle || cfg?.ownerName || '爱在图床';
      if (cfg?.siteIcon) {
        const link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
        if (link) link.href = cfg.siteIcon;
      }
    } catch {
      // keep defaults
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const info = await api.checkSession();
      setSession(info);
      return info;
    } catch {
      const fallback: SessionInfo = { valid: false, adminRequired: true, userRequired: false };
      setSession(fallback);
      return fallback;
    } finally {
      setLoadingAuth(false);
    }
  }, []);

  useEffect(() => {
    refreshConfig();
    refreshSession();
  }, [refreshConfig, refreshSession]);

  return (
    <AppContext.Provider
      value={{
        userConfig,
        session,
        loadingAuth,
        theme,
        toggleTheme,
        refreshSession,
        refreshConfig,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
