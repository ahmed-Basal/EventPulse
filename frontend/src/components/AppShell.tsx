'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bell,
  Building2,
  CalendarPlus,
  CheckCheck,
  Compass,
  LogOut,
  Menu,
  Moon,
  QrCode,
  Shield,
  Sun,
  Ticket,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth, useTheme } from '@/lib/providers';
import { getInitials } from '@/lib/api';
import { DemoRoleKey } from '@/lib/types';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const {
    user,
    notifications,
    unreadCount,
    logout,
    loginDemo,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAuth();

  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const isOrganizer = user?.roles.includes('ORGANIZER') || user?.roles.includes('ADMIN');
  const canCheckIn =
    user?.roles.includes('CHECKIN_STAFF') || user?.roles.includes('ORGANIZER') || user?.roles.includes('ADMIN');
  const canOpenOps =
    user?.roles.includes('ADMIN') ||
    user?.roles.includes('FINANCE_MANAGER') ||
    user?.roles.includes('SUPPORT_AGENT');

  const navLinks = [
    { href: '/events', label: 'Explore', icon: Compass, show: true },
    { href: '/workspaces', label: 'Workspaces', icon: Building2, show: Boolean(user) },
    { href: '/tickets', label: 'Tickets', icon: Ticket, show: Boolean(user) },
    { href: '/checkin', label: 'Check-In', icon: QrCode, show: Boolean(canCheckIn) },
    { href: '/events/new', label: 'Host Event', icon: CalendarPlus, show: Boolean(isOrganizer) },
    {
      href: '/admin',
      label: user?.roles.includes('ADMIN')
        ? 'Command Center'
        : user?.roles.includes('FINANCE_MANAGER')
          ? 'Finance Ops'
          : 'Support Desk',
      icon: Shield,
      show: Boolean(canOpenOps),
    },
  ].filter((item) => item.show);

  const handleDemoSwitch = async (role: DemoRoleKey) => {
    setAccountOpen(false);
    setMobileOpen(false);
    await loginDemo(role);
    router.refresh();
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header
        className="sticky top-0 z-50 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'var(--ep-nav-bg)',
          borderColor: 'var(--ep-border)',
        }}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand Mark */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ backgroundColor: 'var(--ep-primary)', color: 'var(--ep-primary-ink)' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M4 13h4l2.5-6 3.5 10 2.5-4H20"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span>EventPulse</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/events'
                    ? pathname === '/events'
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--ep-primary-soft)' : 'transparent',
                      color: active ? 'var(--ep-primary)' : 'var(--ep-text-secondary)',
                    }}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="flex h-9 w-9 items-center justify-center rounded-lg border transition-colors"
              style={{
                backgroundColor: 'var(--ep-surface-2)',
                borderColor: 'var(--ep-border)',
                color: 'var(--ep-text-secondary)',
              }}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user && (
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors"
                  style={{
                    backgroundColor: 'var(--ep-surface-2)',
                    borderColor: 'var(--ep-border)',
                    color: 'var(--ep-text-secondary)',
                  }}
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span
                      className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold text-white"
                      style={{ backgroundColor: 'var(--ep-accent)' }}
                    >
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    className="ep-surface absolute right-0 mt-2 w-80 overflow-hidden rounded-xl sm:w-96"
                    style={{ boxShadow: 'var(--ep-shadow-float)' }}
                  >
                    <div
                      className="flex items-center justify-between border-b px-4 py-3"
                      style={{ borderColor: 'var(--ep-border)' }}
                    >
                      <span className="font-display text-sm font-bold">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllNotificationsRead()}
                          className="flex items-center gap-1 text-xs font-semibold"
                          style={{ color: 'var(--ep-primary)' }}
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: 'var(--ep-border)' }}>
                      {notifications.length === 0 ? (
                        <div className="p-6 text-center text-sm" style={{ color: 'var(--ep-text-muted)' }}>
                          All caught up. Live alerts appear here instantly.
                        </div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.link) router.push(n.link);
                            }}
                            className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:opacity-90"
                            style={{
                              backgroundColor: n.isRead ? 'transparent' : 'var(--ep-primary-soft)',
                            }}
                          >
                            <span
                              className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor: n.isRead ? 'var(--ep-border-strong)' : 'var(--ep-primary)',
                              }}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold">{n.title}</p>
                              <p className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ep-text-secondary)' }}>
                                {n.message}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {user ? (
              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  onClick={() => setAccountOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm font-semibold transition-colors"
                  style={{
                    backgroundColor: 'var(--ep-surface-2)',
                    borderColor: 'var(--ep-border)',
                  }}
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-bold"
                    style={{ backgroundColor: 'var(--ep-primary)', color: 'var(--ep-primary-ink)' }}
                  >
                    {getInitials(user.displayName)}
                  </span>
                  <span className="hidden max-w-[110px] truncate sm:inline">{user.displayName}</span>
                </button>

                {accountOpen && (
                  <div
                    className="ep-surface absolute right-0 mt-2 w-64 overflow-hidden rounded-xl p-2"
                    style={{ boxShadow: 'var(--ep-shadow-float)' }}
                  >
                    <div className="border-b px-3 py-2.5" style={{ borderColor: 'var(--ep-border)' }}>
                      <p className="truncate text-sm font-bold">{user.displayName}</p>
                      <p className="truncate text-xs" style={{ color: 'var(--ep-text-muted)' }}>
                        {user.email}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {user.roles.map((r) => (
                          <span
                            key={r}
                            className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--ep-primary-soft)',
                              color: 'var(--ep-primary)',
                            }}
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="py-1.5">
                      <Link
                        href={`/profiles/${user.username}`}
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:opacity-80"
                      >
                        <UserIcon className="h-4 w-4" />
                        Public Profile
                      </Link>
                      <Link
                        href="/tickets"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:opacity-80"
                      >
                        <Ticket className="h-4 w-4" />
                        Ticket Wallet
                      </Link>
                      <Link
                        href="/workspaces"
                        onClick={() => setAccountOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:opacity-80"
                      >
                        <Building2 className="h-4 w-4" />
                        SaaS Workspaces
                      </Link>
                    </div>

                    <div className="border-t pt-2" style={{ borderColor: 'var(--ep-border)' }}>
                      <p className="px-3 pb-1 text-[11px] font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
                        Switch Demo Role
                      </p>
                      <div className="grid grid-cols-2 gap-1 px-1 pb-2">
                        {(
                          [
                            'admin',
                            'organizer',
                            'finance',
                            'support',
                            'checkin',
                            'speaker',
                            'moderator',
                            'member',
                          ] as const
                        ).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => handleDemoSwitch(r)}
                            className="rounded-md px-2 py-1 text-xs font-semibold capitalize transition-colors"
                            style={{
                              backgroundColor: 'var(--ep-surface-2)',
                              color: 'var(--ep-text-secondary)',
                            }}
                          >
                            {r}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          setAccountOpen(false);
                          await logout();
                          router.push('/');
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold"
                        style={{ color: 'var(--ep-accent)' }}
                      >
                        <LogOut className="h-4 w-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/auth/login" className="ep-btn-secondary px-3.5 py-2 text-sm">
                  Sign In
                </Link>
                <Link href="/auth/register" className="ep-btn-primary hidden px-4 py-2 text-sm sm:inline-flex">
                  Get Started
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Toggle mobile menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg border md:hidden"
              style={{
                backgroundColor: 'var(--ep-surface-2)',
                borderColor: 'var(--ep-border)',
              }}
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div
            className="border-t px-4 py-3 md:hidden"
            style={{ backgroundColor: 'var(--ep-surface)', borderColor: 'var(--ep-border)' }}
          >
            <div className="flex flex-col gap-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold"
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
              {!user && (
                <Link
                  href="/auth/register"
                  onClick={() => setMobileOpen(false)}
                  className="ep-btn-primary mt-2 px-4 py-2.5 text-center text-sm"
                >
                  Create Free Account
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer
        className="mt-16 border-t py-10"
        style={{
          backgroundColor: 'var(--ep-bg-subtle)',
          borderColor: 'var(--ep-border)',
        }}
      >
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <div className="flex items-center gap-2 font-display text-base font-extrabold">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: 'var(--ep-primary)' }}
              />
              EventPulse
            </div>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
              Multi-tenant event discovery, concurrency-safe Stripe ticketing, and live community operations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm font-medium" style={{ color: 'var(--ep-text-secondary)' }}>
            <Link href="/events" className="hover:underline">
              Explore Events
            </Link>
            <Link href="/workspaces" className="hover:underline">
              Pricing &amp; Plans
            </Link>
            <Link href="/auth/login" className="hover:underline">
              Demo Access
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
