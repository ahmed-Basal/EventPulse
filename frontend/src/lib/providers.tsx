'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { API_BASE, apiFetch, getClientToken, setClientToken } from './api';
import { AuthUserProfile, NotificationItem } from './types';

// --- Theme Context ---
type Theme = 'dark' | 'light';
interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}
const ThemeContext = createContext<ThemeContextValue>({ theme: 'light', toggleTheme: () => {} });
export const useTheme = () => useContext(ThemeContext);

// --- Toast Context ---
interface ToastMessage {
  id: string;
  title: string;
  variant: 'success' | 'error' | 'info';
}
interface ToastContextValue {
  toast: (title: string, variant?: 'success' | 'error' | 'info') => void;
}
const ToastContext = createContext<ToastContextValue>({ toast: () => {} });
export const useToast = () => useContext(ToastContext);

// --- Auth & Notifications Context ---
interface AuthContextValue {
  user: AuthUserProfile | null;
  loading: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  loginDemo: (role: 'admin' | 'organizer' | 'moderator' | 'member') => Promise<void>;
  logout: () => Promise<void>;
  setAuthSession: (user: AuthUserProfile, accessToken: string) => void;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  notifications: [],
  unreadCount: 0,
  refreshUser: async () => {},
  refreshNotifications: async () => {},
  loginDemo: async () => {},
  logout: async () => {},
  setAuthSession: () => {},
  markNotificationRead: async () => {},
  markAllNotificationsRead: async () => {},
});
export const useAuth = () => useContext(AuthContext);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15_000, retry: 1 },
        },
      }),
  );

  // Theme state (default Light warm alabaster — switches seamlessly to Deep Obsidian Dark)
  const [theme, setTheme] = useState<Theme>('light');
  useEffect(() => {
    const saved = window.localStorage.getItem('ep_theme') as Theme | null;
    const initial: Theme = saved === 'dark' || saved === 'light' ? saved : 'light';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: Theme = prev === 'dark' ? 'light' : 'dark';
      window.localStorage.setItem('ep_theme', next);
      document.documentElement.setAttribute('data-theme', next);
      return next;
    });
  }, []);

  // Toast state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toast = useCallback((title: string, variant: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  // Auth & live SSE Notifications
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await apiFetch<{ items: NotificationItem[]; unreadCount: number }>('/notifications');
      setNotifications(res.items);
      setUnreadCount(res.unreadCount);
    } catch {
      // ignore if guest
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await apiFetch<AuthUserProfile>('/auth/me');
      setUser(profile);
      setUnreadCount(profile.unreadNotifications ?? 0);
      await refreshNotifications();
    } catch {
      setUser(null);
      setNotifications([]);
      setUnreadCount(0);
    } finally {
      setLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Real-time SSE notification stream when authenticated
  useEffect(() => {
    if (!user) return;
    const token = getClientToken();
    const url = token
      ? `${API_BASE}/notifications/stream?token=${encodeURIComponent(token)}`
      : `${API_BASE}/notifications/stream`;

    const es = new EventSource(url, { withCredentials: true });
    es.addEventListener('notification', (event) => {
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as NotificationItem;
        setNotifications((prev) => [parsed, ...prev].slice(0, 30));
        setUnreadCount((c) => c + 1);
        toast(`${parsed.title}: ${parsed.message}`, 'info');
      } catch {
        // ignore parse errors
      }
    });

    return () => {
      es.close();
    };
  }, [user, toast]);

  const setAuthSession = useCallback(
    (nextUser: AuthUserProfile, accessToken: string) => {
      setClientToken(accessToken);
      setUser(nextUser);
      setUnreadCount(nextUser.unreadNotifications ?? 0);
      queryClient.invalidateQueries();
      refreshNotifications();
    },
    [queryClient, refreshNotifications],
  );

  const loginDemo = useCallback(
    async (role: 'admin' | 'organizer' | 'moderator' | 'member') => {
      const res = await apiFetch<{ user: AuthUserProfile; accessToken: string }>('/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setAuthSession(res.user, res.accessToken);
      toast(`Signed in as ${res.user.displayName} (${role})`, 'success');
    },
    [setAuthSession, toast],
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // clear locally anyway
    }
    setClientToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    queryClient.invalidateQueries();
    toast('Signed out cleanly.', 'info');
  }, [queryClient, toast]);

  const markNotificationRead = useCallback(async (id: string) => {
    await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await apiFetch('/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeContext.Provider value={{ theme, toggleTheme }}>
        <ToastContext.Provider value={{ toast }}>
          <AuthContext.Provider
            value={{
              user,
              loading,
              notifications,
              unreadCount,
              refreshUser,
              refreshNotifications,
              loginDemo,
              logout,
              setAuthSession,
              markNotificationRead,
              markAllNotificationsRead,
            }}
          >
            {children}
            {/* Live Toast Stack */}
            <div
              aria-live="polite"
              className="fixed bottom-5 right-5 z-[100] flex max-w-sm flex-col gap-2"
            >
              {toasts.map((t) => (
                <div
                  key={t.id}
                  role="status"
                  className="rounded-xl border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md"
                  style={{
                    backgroundColor: 'var(--ep-surface)',
                    borderColor:
                      t.variant === 'error'
                        ? 'var(--ep-accent-border)'
                        : t.variant === 'success'
                          ? 'var(--ep-primary-border)'
                          : 'var(--ep-border-strong)',
                    color: 'var(--ep-text)',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          t.variant === 'error'
                            ? 'var(--ep-accent)'
                            : t.variant === 'success'
                              ? 'var(--ep-primary)'
                              : 'var(--ep-amber)',
                      }}
                    />
                    <span>{t.title}</span>
                  </div>
                </div>
              ))}
            </div>
          </AuthContext.Provider>
        </ToastContext.Provider>
      </ThemeContext.Provider>
    </QueryClientProvider>
  );
}
