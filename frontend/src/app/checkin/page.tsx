'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock, QrCode, RefreshCw, ShieldAlert, Ticket } from 'lucide-react';
import { apiFetch, formatEventDate } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';

interface CheckInConsoleResponse {
  stats: {
    totalPaid: number;
    checkedInCount: number;
    pendingArrival: number;
  };
  tickets: Array<{
    id: string;
    checkInCode: string | null;
    checkedInAt: string | null;
    quantity: number;
    event: { id: string; title: string; slug: string; city: string; venue: string; date: string };
    user: { id: string; displayName: string; email: string; username: string };
  }>;
}

export default function CheckInConsolePage() {
  const queryClient = useQueryClient();
  const { user, loading } = useAuth();
  const { toast } = useToast();

  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [lastVerified, setLastVerified] = useState<{ attendee: string; event: string; code: string } | null>(
    null,
  );

  const canCheckIn = Boolean(
    user &&
      (user.permissions?.includes('tickets:checkin') ||
        user.roles.includes('CHECKIN_STAFF') ||
        user.roles.includes('ORGANIZER') ||
        user.roles.includes('ADMIN')),
  );

  const { data, isLoading } = useQuery<CheckInConsoleResponse>({
    queryKey: ['checkin-console', user?.id],
    enabled: canCheckIn,
    queryFn: () => apiFetch<CheckInConsoleResponse>('/payments/checkin/recent'),
  });

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-12">Loading Check-In Console...</div>;

  if (!user || !canCheckIn) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10" style={{ color: 'var(--ep-accent)' }} />
        <h1 className="mt-4 font-display text-2xl font-bold">Venue Check-In Staff Access Required</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Sign in with the CHECKIN_STAFF, ORGANIZER, or ADMIN role to validate attendee QR boarding passes.
        </p>
        <Link href="/auth/login" className="ep-btn-primary mt-6 inline-flex px-5 py-2.5 text-sm">
          Sign In
        </Link>
      </div>
    );
  }

  const verifyCode = async (targetCode: string) => {
    const cleaned = targetCode.trim().toUpperCase();
    if (!cleaned) return;
    setVerifying(true);
    try {
      const res = await apiFetch<{
        checkInCode: string;
        attendee: { displayName: string };
        event: { title: string };
      }>('/payments/checkin', {
        method: 'POST',
        body: JSON.stringify({ checkInCode: cleaned }),
      });
      setLastVerified({
        attendee: res.attendee.displayName,
        event: res.event.title,
        code: res.checkInCode,
      });
      setCode('');
      toast(`Verified entry for ${res.attendee.displayName} (${res.checkInCode})`, 'success');
      queryClient.invalidateQueries({ queryKey: ['checkin-console'] });
    } catch (err: any) {
      toast(err.message || 'Invalid or already checked-in ticket code.', 'error');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">Venue Check-In Console</h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
            Event-day door scanner for Check-In Staff, Organizers, and Admins. Prevents duplicate pass entry atomically.
          </p>
        </div>
        <button
          type="button"
          onClick={() => queryClient.invalidateQueries({ queryKey: ['checkin-console'] })}
          className="ep-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Roster
        </button>
      </div>

      {/* Live Headcount Bar */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3 tabular-nums">
        <div className="ep-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
            <span>Confirmed Paid Passes</span>
            <Ticket className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold">{data?.stats.totalPaid ?? '—'}</div>
        </div>
        <div className="ep-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
            <span>Checked In</span>
            <CheckCircle2 className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold" style={{ color: 'var(--ep-primary)' }}>
            {data?.stats.checkedInCount ?? '—'}
          </div>
        </div>
        <div className="ep-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
            <span>Awaiting Arrival</span>
            <Clock className="h-4 w-4" style={{ color: 'var(--ep-amber)' }} />
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold">{data?.stats.pendingArrival ?? '—'}</div>
        </div>
      </div>

      {/* Scanner Input Card */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          verifyCode(code);
        }}
        className="ep-surface mt-6 rounded-2xl p-6"
      >
        <label className="flex items-center gap-2 font-display text-lg font-bold">
          <QrCode className="h-5 w-5" style={{ color: 'var(--ep-primary)' }} />
          Scan or Type Boarding Pass Code
        </label>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="EP-SF26-8492"
            className="ep-input flex-1 px-4 py-3 font-mono text-base uppercase tracking-wider"
          />
          <button
            type="submit"
            disabled={verifying || !code.trim()}
            className="ep-btn-primary px-6 py-3 text-sm"
          >
            {verifying ? 'Validating...' : 'Verify & Admit'}
          </button>
        </div>

        {lastVerified && (
          <div
            className="mt-4 flex items-center gap-3 rounded-xl border p-4 text-sm font-semibold"
            style={{
              backgroundColor: 'var(--ep-primary-soft)',
              borderColor: 'var(--ep-primary-border)',
              color: 'var(--ep-primary)',
            }}
          >
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            <span>
              Admitted <strong>{lastVerified.attendee}</strong> ({lastVerified.code}) — {lastVerified.event}
            </span>
          </div>
        )}
      </form>

      {/* Active Guest List */}
      <div className="ep-surface mt-6 overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-sm">
          <thead
            className="border-b text-xs uppercase tracking-wider"
            style={{ borderColor: 'var(--ep-border)', color: 'var(--ep-text-muted)' }}
          >
            <tr>
              <th className="px-5 py-3.5">Attendee</th>
              <th className="px-5 py-3.5">Event</th>
              <th className="px-5 py-3.5">Pass Code</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Door Action</th>
            </tr>
          </thead>
          <tbody className="divide-y" style={{ borderColor: 'var(--ep-border)' }}>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center" style={{ color: 'var(--ep-text-muted)' }}>
                  Loading paid passes...
                </td>
              </tr>
            ) : (
              data?.tickets.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3.5">
                    <div className="font-semibold">{t.user.displayName}</div>
                    <div className="text-xs" style={{ color: 'var(--ep-text-muted)' }}>
                      {t.user.email}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-medium">{t.event.title}</div>
                    <div className="text-xs" style={{ color: 'var(--ep-text-muted)' }}>
                      {formatEventDate(t.event.date)} · {t.event.city}
                    </div>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs font-bold">{t.checkInCode || '—'}</td>
                  <td className="px-5 py-3.5">
                    {t.checkedInAt ? (
                      <span
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-bold"
                        style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        CHECKED IN
                      </span>
                    ) : (
                      <span
                        className="rounded px-2 py-0.5 font-mono text-xs font-bold"
                        style={{ backgroundColor: 'var(--ep-amber-soft)', color: 'var(--ep-amber)' }}
                      >
                        PENDING
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {!t.checkedInAt && t.checkInCode && (
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => verifyCode(t.checkInCode!)}
                        className="ep-btn-primary px-3 py-1.5 text-xs"
                      >
                        Check In
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
