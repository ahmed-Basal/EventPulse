'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/providers';

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSent(true);
      toast('Password reset email dispatched.', 'success');
    } catch (err: any) {
      toast(err.message || 'Could not process request.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="ep-surface rounded-2xl p-7">
        <h1 className="font-display text-2xl font-extrabold">Reset your password</h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Enter your email and we will send a secure 60-minute password reset link.
        </p>
        {sent ? (
          <div className="mt-6 space-y-4">
            <div
              className="rounded-xl p-4 text-sm font-medium"
              style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
            >
              If an account exists for {email}, a reset link has been delivered via our Email Service.
            </div>
            <Link href="/auth/login" className="ep-btn-secondary flex w-full justify-center py-2.5 text-sm">
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
            <button type="submit" disabled={loading} className="ep-btn-primary w-full py-2.5 text-sm">
              {loading ? 'Sending...' : 'Send Reset Link'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
