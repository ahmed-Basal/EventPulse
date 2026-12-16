'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  DollarSign,
  Headphones,
  Mic,
  QrCode,
  Shield,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { AuthUserProfile, DemoRoleKey } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const { setAuthSession, loginDemo } = useAuth();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUserProfile; accessToken: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthSession(res.user, res.accessToken);
      toast(`Welcome back, ${res.user.displayName}!`, 'success');
      router.push('/events');
    } catch (err: any) {
      toast(err.message || 'Sign in failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async (role: DemoRoleKey) => {
    setLoading(true);
    try {
      await loginDemo(role);
      const destination: Record<DemoRoleKey, string> = {
        admin: '/admin',
        finance: '/admin',
        support: '/admin',
        checkin: '/checkin',
        organizer: '/workspaces',
        speaker: '/events',
        moderator: '/events',
        member: '/events',
      };
      router.push(destination[role]);
    } catch (err: any) {
      toast(err.message || 'Demo login failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const demoCards: Array<{ role: DemoRoleKey; title: string; desc: string; icon: any }> = [
    {
      role: 'admin',
      title: 'Platform Admin',
      desc: 'Full Command Center, 8-role RBAC Matrix, Moderation & Audit',
      icon: Shield,
    },
    {
      role: 'organizer',
      title: 'Workspace Organizer',
      desc: 'Host events, manage SaaS Workspaces, Stripe plans & teams',
      icon: Wrench,
    },
    {
      role: 'finance',
      title: 'Finance Manager',
      desc: 'SaaS MRR ledger, Stripe refunds & CSV settlement exports',
      icon: DollarSign,
    },
    {
      role: 'support',
      title: 'Support Agent',
      desc: 'Live Email Inspector, resend test emails & order lookup',
      icon: Headphones,
    },
    {
      role: 'checkin',
      title: 'Check-In Staff',
      desc: 'Dedicated Venue Door Scanner for QR boarding pass entry',
      icon: QrCode,
    },
    {
      role: 'speaker',
      title: 'Featured Speaker',
      desc: 'Verified SPEAKER badge & ability to pin official Q&A answers',
      icon: Mic,
    },
    {
      role: 'moderator',
      title: 'Community Moderator',
      desc: 'Pin and remove live Q&A posts across technical sessions',
      icon: Users,
    },
    {
      role: 'member',
      title: 'Member / Attendee',
      desc: 'Explore events, free RSVP, waitlist & QR Ticket Wallet',
      icon: User,
    },
  ];

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[0.82fr_1.18fr] lg:items-start">
      <div className="ep-surface rounded-2xl p-7">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Sign in to EventPulse</h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Access your tickets, multi-tenant workspaces, and role-scoped operations.
        </p>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Password
              </label>
              <Link href="/auth/forgot-password" className="text-xs font-semibold hover:underline" style={{ color: 'var(--ep-primary)' }}>
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <button type="submit" disabled={loading} className="ep-btn-primary w-full py-2.5 text-sm">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          New to EventPulse?{' '}
          <Link href="/auth/register" className="font-bold hover:underline" style={{ color: 'var(--ep-primary)' }}>
            Create an account
          </Link>
        </p>
      </div>

      {/* 8-Role RBAC Instant Demo Panel */}
      <div className="ep-surface rounded-2xl p-7">
        <h2 className="font-display text-xl font-bold">Instant Demo Access (8 RBAC Roles)</h2>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Test every SaaS permission tier in one click. Password for manual sign-in:{' '}
          <code className="rounded px-1.5 py-0.5 font-mono text-xs" style={{ backgroundColor: 'var(--ep-surface-2)' }}>
            Password123!
          </code>
          .
        </p>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          {demoCards.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.role}
                type="button"
                disabled={loading}
                onClick={() => handleDemo(item.role)}
                className="flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors hover:border-[var(--ep-primary)]"
                style={{ backgroundColor: 'var(--ep-surface-2)', borderColor: 'var(--ep-border)' }}
              >
                <span
                  className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
                  style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold">{item.title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--ep-text-secondary)' }}>
                    {item.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
