'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Mail, Ticket } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { TicketOrder } from '@/lib/types';

function CheckoutSuccessInner() {
  const searchParams = useSearchParams();
  const orderId = searchParams.get('orderId');

  const { data: order } = useQuery<TicketOrder>({
    queryKey: ['order-success', orderId],
    enabled: Boolean(orderId),
    queryFn: () => apiFetch<TicketOrder>(`/payments/orders/${orderId}`),
  });

  return (
    <div className="mx-auto max-w-lg px-4 py-16">
      <div className="ep-surface rounded-2xl p-8 text-center">
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl"
          style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
        >
          <CheckCircle2 className="h-8 w-8" />
        </div>

        <h1 className="mt-5 font-display text-2xl font-extrabold">Ticket Confirmed</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          {order
            ? `Your seat for ${order.event.title} is reserved and your confirmation email has been dispatched.`
            : 'Your payment succeeded and your boarding pass is ready.'}
        </p>

        {order?.checkInCode && (
          <div
            className="mt-6 rounded-xl border border-dashed py-4 font-mono text-2xl font-extrabold tracking-widest"
            style={{
              backgroundColor: 'var(--ep-surface-2)',
              borderColor: 'var(--ep-primary-border)',
              color: 'var(--ep-primary)',
            }}
          >
            {order.checkInCode}
          </div>
        )}

        <div
          className="mt-5 flex items-center justify-center gap-2 text-xs font-medium"
          style={{ color: 'var(--ep-text-muted)' }}
        >
          <Mail className="h-3.5 w-3.5" />
          Receipt &amp; QR pass delivered via EventPulse Email Service
        </div>

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link href="/tickets" className="ep-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm">
            <Ticket className="h-4 w-4" />
            Open Ticket Wallet
          </Link>
          <Link href="/events" className="ep-btn-secondary inline-flex items-center justify-center px-5 py-2.5 text-sm">
            Explore More Events
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-4 py-16">Loading confirmation...</div>}>
      <CheckoutSuccessInner />
    </Suspense>
  );
}
