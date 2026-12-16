'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Ticket } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/providers';
import { TicketOrder } from '@/lib/types';
import { TicketPassCard } from '@/components/TicketPassCard';

export default function TicketsPage() {
  const { user, loading } = useAuth();
  const [filter, setFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'REFUNDED'>('ALL');

  const { data: orders = [], isLoading } = useQuery<TicketOrder[]>({
    queryKey: ['my-orders', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<TicketOrder[]>('/payments/orders/mine'),
  });

  if (loading) {
    return <div className="mx-auto max-w-5xl px-4 py-12">Loading ticket wallet...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Sign in to open your Ticket Wallet</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Your QR check-in boarding passes and Stripe receipts are tied to your EventPulse account.
        </p>
        <Link href="/auth/login" className="ep-btn-primary mt-6 inline-flex px-5 py-2.5 text-sm">
          Sign In
        </Link>
      </div>
    );
  }

  const filtered = filter === 'ALL' ? orders : orders.filter((o) => o.status === filter);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">Ticket Wallet</h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
            Present your QR boarding pass or monospace code at the event entrance.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'PAID', 'PENDING', 'REFUNDED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className="rounded-lg px-3 py-1.5 text-xs font-bold"
              style={{
                backgroundColor: filter === tab ? 'var(--ep-primary)' : 'var(--ep-surface-2)',
                color: filter === tab ? 'var(--ep-primary-ink)' : 'var(--ep-text-secondary)',
              }}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-5">
        {isLoading ? (
          <div className="ep-surface h-48 animate-pulse rounded-2xl" />
        ) : filtered.length === 0 ? (
          <div className="ep-surface rounded-2xl p-12 text-center">
            <Ticket className="mx-auto h-8 w-8" style={{ color: 'var(--ep-text-muted)' }} />
            <p className="mt-3 font-display text-lg font-bold">No tickets in this view</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
              Explore upcoming paid workshops and conferences to book your first pass.
            </p>
            <Link href="/events" className="ep-btn-primary mt-5 inline-flex px-5 py-2.5 text-sm">
              Explore Events
            </Link>
          </div>
        ) : (
          filtered.map((order) => <TicketPassCard key={order.id} order={order} />)
        )}
      </div>
    </div>
  );
}
