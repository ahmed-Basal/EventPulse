'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { Calendar, CheckCircle2, Copy, MapPin, RefreshCw } from 'lucide-react';
import { TicketOrder } from '@/lib/types';
import { formatEventDate, formatEventTime, formatMoneyAlways } from '@/lib/api';
import { useToast } from '@/lib/providers';

export function TicketPassCard({ order }: { order: TicketOrder }) {
  const [qrUrl, setQrUrl] = useState<string>('');
  const { toast } = useToast();

  useEffect(() => {
    if (!order.checkInCode) return;
    QRCode.toDataURL(order.checkInCode, { width: 168, margin: 1 })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [order.checkInCode]);

  const copyCode = () => {
    if (!order.checkInCode) return;
    navigator.clipboard?.writeText(order.checkInCode);
    toast(`Copied check-in code ${order.checkInCode}`, 'success');
  };

  const statusColor =
    order.status === 'PAID'
      ? 'var(--ep-primary)'
      : order.status === 'REFUNDED'
        ? 'var(--ep-accent)'
        : 'var(--ep-amber)';

  return (
    <div className="ep-surface grid overflow-hidden rounded-2xl md:grid-cols-[1fr_230px]">
      {/* Left Ticket Stub */}
      <div className="flex flex-col justify-between p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-md px-2.5 py-0.5 font-mono text-xs font-bold uppercase"
              style={{
                backgroundColor:
                  order.status === 'PAID'
                    ? 'var(--ep-primary-soft)'
                    : order.status === 'REFUNDED'
                      ? 'var(--ep-accent-soft)'
                      : 'var(--ep-amber-soft)',
                color: statusColor,
              }}
            >
              {order.status}
            </span>
            <span
              className="rounded-md px-2 py-0.5 font-mono text-xs font-semibold uppercase"
              style={{ backgroundColor: 'var(--ep-surface-2)', color: 'var(--ep-text-muted)' }}
            >
              {order.provider}
            </span>
            {order.checkedInAt && (
              <span
                className="flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold"
                style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Checked In
              </span>
            )}
          </div>

          <Link href={`/events/${order.event.slug}`} className="mt-3 block">
            <h3 className="font-display text-xl font-bold tracking-tight hover:underline">
              {order.event.title}
            </h3>
          </Link>

          <div className="mt-3 space-y-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 shrink-0" style={{ color: 'var(--ep-primary)' }} />
              <span>
                {formatEventDate(order.event.date)} at {formatEventTime(order.event.date)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0" style={{ color: 'var(--ep-text-muted)' }} />
              <span>
                {order.event.venue}, {order.event.city}
              </span>
            </div>
          </div>
        </div>

        <div
          className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t pt-4 text-sm tabular-nums"
          style={{ borderColor: 'var(--ep-border)' }}
        >
          <div>
            <span style={{ color: 'var(--ep-text-muted)' }}>Total Paid </span>
            <span className="font-mono font-bold">
              {formatMoneyAlways(order.totalAmountCents, order.currency)}
            </span>
            <span className="ml-2 text-xs" style={{ color: 'var(--ep-text-muted)' }}>
              ({order.quantity} {order.quantity === 1 ? 'seat' : 'seats'})
            </span>
          </div>
          {order.status === 'PENDING' && (
            <Link
              href={`/checkout/sandbox?orderId=${order.id}`}
              className="ep-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Complete Checkout
            </Link>
          )}
        </div>
      </div>

      {/* Right QR Boarding Pass Stub */}
      <div
        className="flex flex-col items-center justify-center border-t border-dashed p-6 md:border-l md:border-t-0"
        style={{
          backgroundColor: 'var(--ep-surface-2)',
          borderColor: 'var(--ep-border-strong)',
        }}
      >
        {order.status === 'PAID' && order.checkInCode ? (
          <>
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`QR pass ${order.checkInCode}`}
                className="h-32 w-32 rounded-xl border bg-white p-1.5"
                style={{ borderColor: 'var(--ep-border)' }}
              />
            ) : (
              <div className="flex h-32 w-32 items-center justify-center rounded-xl bg-white text-xs text-black">
                QR Ready
              </div>
            )}
            <button
              type="button"
              onClick={copyCode}
              className="mt-3 flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-xs font-bold tracking-wider transition-colors"
              style={{
                backgroundColor: 'var(--ep-surface)',
                borderColor: 'var(--ep-primary-border)',
                color: 'var(--ep-primary)',
              }}
            >
              {order.checkInCode}
              <Copy className="h-3 w-3" />
            </button>
          </>
        ) : (
          <div className="text-center text-xs font-medium" style={{ color: 'var(--ep-text-muted)' }}>
            {order.status === 'REFUNDED'
              ? 'Pass revoked after refund.'
              : 'QR pass unlocks after payment.'}
          </div>
        )}
      </div>
    </div>
  );
}
