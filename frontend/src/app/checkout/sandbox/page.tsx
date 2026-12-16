'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { apiFetch, formatEventDate, formatMoneyAlways } from '@/lib/api';
import { useToast } from '@/lib/providers';
import { TicketOrder } from '@/lib/types';

function SandboxCheckoutInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const orderId = searchParams.get('orderId');
  const [paying, setPaying] = useState(false);

  const { data: order, isLoading, isError } = useQuery<TicketOrder>({
    queryKey: ['order-status', orderId],
    enabled: Boolean(orderId),
    queryFn: () => apiFetch<TicketOrder>(`/payments/orders/${orderId}`),
  });

  if (!orderId || isError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Checkout session unavailable</h1>
        <Link href="/events" className="ep-btn-primary mt-5 inline-flex px-5 py-2.5 text-sm">
          Return to Events
        </Link>
      </div>
    );
  }

  if (isLoading || !order) {
    return <div className="mx-auto max-w-lg px-4 py-16 text-center">Loading checkout session...</div>;
  }

  const handleConfirm = async () => {
    setPaying(true);
    try {
      await apiFetch(`/payments/orders/${order.id}/sandbox-complete`, { method: 'POST' });
      toast('Payment confirmed! Boarding pass and email receipt generated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      queryClient.invalidateQueries({ queryKey: ['events-list'] });
      router.push(`/checkout/success?orderId=${order.id}`);
    } catch (err: any) {
      toast(err.message || 'Payment failed.', 'error');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <div className="ep-surface overflow-hidden rounded-2xl">
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ backgroundColor: 'var(--ep-surface-2)', borderColor: 'var(--ep-border)' }}
        >
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <CreditCard className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
            Stripe Sandbox Checkout
          </div>
          <span
            className="rounded-md px-2 py-0.5 font-mono text-[11px] font-bold uppercase"
            style={{ backgroundColor: 'var(--ep-amber-soft)', color: 'var(--ep-amber)' }}
          >
            Test Mode
          </span>
        </div>

        <div className="space-y-5 p-6">
          <div>
            <h1 className="font-display text-xl font-bold">{order.event.title}</h1>
            <p className="mt-1 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
              {formatEventDate(order.event.date)} · {order.event.venue}, {order.event.city}
            </p>
          </div>

          <div
            className="space-y-2 rounded-xl border p-4 text-sm tabular-nums"
            style={{ backgroundColor: 'var(--ep-surface-2)', borderColor: 'var(--ep-border)' }}
          >
            <div className="flex justify-between">
              <span style={{ color: 'var(--ep-text-secondary)' }}>
                Admission ({order.quantity} × {formatMoneyAlways(order.unitPriceCents, order.currency)})
              </span>
              <span className="font-mono font-semibold">
                {formatMoneyAlways(order.totalAmountCents, order.currency)}
              </span>
            </div>
            <div className="flex justify-between text-xs" style={{ color: 'var(--ep-text-muted)' }}>
              <span>Included SaaS platform fee</span>
              <span className="font-mono">
                {formatMoneyAlways(order.platformFeeCents, order.currency)}
              </span>
            </div>
            <div
              className="flex justify-between border-t pt-2.5 text-base font-bold"
              style={{ borderColor: 'var(--ep-border)' }}
            >
              <span>Total due</span>
              <span className="font-mono">{formatMoneyAlways(order.totalAmountCents, order.currency)}</span>
            </div>
          </div>

          <div className="rounded-xl border p-4 text-xs leading-relaxed" style={{ borderColor: 'var(--ep-border)', color: 'var(--ep-text-secondary)' }}>
            <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--ep-text)' }}>
              <ShieldCheck className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
              Atomic Fulfillment Pipeline
            </div>
            <p className="mt-1">
              Confirming runs the exact same PostgreSQL advisory-locked fulfillment handler as live Stripe
              webhooks: reserves your seat, generates your QR pass, writes an AuditLog entry, and dispatches a
              transactional confirmation email.
            </p>
          </div>

          <button
            type="button"
            disabled={paying || order.status === 'PAID'}
            onClick={handleConfirm}
            className="ep-btn-primary flex w-full items-center justify-center gap-2 py-3 text-sm"
          >
            <Lock className="h-4 w-4" />
            {paying
              ? 'Processing Payment...'
              : order.status === 'PAID'
                ? 'Already Paid'
                : `Pay ${formatMoneyAlways(order.totalAmountCents, order.currency)}`}
          </button>

          <Link
            href={`/events/${order.event.slug}`}
            className="block text-center text-xs font-semibold hover:underline"
            style={{ color: 'var(--ep-text-muted)' }}
          >
            Cancel and return to event
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function SandboxCheckoutPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-4 py-16">Loading checkout...</div>}>
      <SandboxCheckoutInner />
    </Suspense>
  );
}
