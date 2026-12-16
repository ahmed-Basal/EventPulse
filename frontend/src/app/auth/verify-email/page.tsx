'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle } from 'lucide-react';
import { apiFetch } from '@/lib/api';

function VerifyInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [state, setState] = useState<'loading' | 'verified' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('Missing verification token.');
      return;
    }
    apiFetch<{ verified: boolean; email: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        setState('verified');
        setMessage(`Email ${res.email} has been verified.`);
      })
      .catch((err) => {
        setState('error');
        setMessage(err.message || 'Verification failed.');
      });
  }, [token]);

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="ep-surface rounded-2xl p-8">
        {state === 'verified' ? (
          <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: 'var(--ep-primary)' }} />
        ) : state === 'error' ? (
          <XCircle className="mx-auto h-10 w-10" style={{ color: 'var(--ep-accent)' }} />
        ) : null}
        <h1 className="mt-4 font-display text-2xl font-bold">
          {state === 'verified' ? 'Email Verified' : state === 'error' ? 'Verification Failed' : 'Verifying...'}
        </h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          {message}
        </p>
        <Link href="/events" className="ep-btn-primary mt-6 inline-flex px-5 py-2.5 text-sm">
          Continue to EventPulse
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-16 text-center">Verifying...</div>}>
      <VerifyInner />
    </Suspense>
  );
}
