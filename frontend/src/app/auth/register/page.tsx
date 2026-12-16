'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { AuthUserProfile } from '@/lib/types';

export default function RegisterPage() {
  const router = useRouter();
  const { setAuthSession } = useAuth();
  const { toast } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'USER' | 'ORGANIZER'>('USER');
  const [organizationName, setOrganizationName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUserProfile; accessToken: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          displayName,
          username,
          email,
          password,
          accountType,
          organizationName: accountType === 'ORGANIZER' ? organizationName : undefined,
        }),
      });
      setAuthSession(res.user, res.accessToken);
      toast('Account created! Welcome verification email sent.', 'success');
      router.push(accountType === 'ORGANIZER' ? '/workspaces' : '/events');
    } catch (err: any) {
      toast(err.message || 'Registration failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-14 sm:px-6">
      <div className="ep-surface rounded-2xl p-7 sm:p-8">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Create your EventPulse account</h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Join as an attendee or provision a multi-tenant organizer workspace in seconds.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(['USER', 'ORGANIZER'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setAccountType(type)}
                className="rounded-xl border py-2.5 text-sm font-bold transition-colors"
                style={{
                  borderColor: accountType === type ? 'var(--ep-primary)' : 'var(--ep-border)',
                  backgroundColor: accountType === type ? 'var(--ep-primary-soft)' : 'var(--ep-surface-2)',
                  color: accountType === type ? 'var(--ep-primary)' : 'var(--ep-text-secondary)',
                }}
              >
                {type === 'USER' ? 'Attendee Account' : 'Organizer + Workspace'}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Full Name
              </label>
              <input
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Hannah Brooks"
                className="ep-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Username
              </label>
              <input
                required
                minLength={3}
                pattern="^[a-zA-Z0-9_]+$"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="hannah_dev"
                className="ep-input w-full px-3.5 py-2.5 font-mono text-sm"
              />
            </div>
          </div>

          {accountType === 'ORGANIZER' && (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Workspace Name
              </label>
              <input
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="e.g. Summit Engineering Guild"
                className="ep-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hannah@example.com"
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <button type="submit" disabled={loading} className="ep-btn-primary w-full py-3 text-sm">
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Already have an account?{' '}
          <Link href="/auth/login" className="font-bold hover:underline" style={{ color: 'var(--ep-primary)' }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
