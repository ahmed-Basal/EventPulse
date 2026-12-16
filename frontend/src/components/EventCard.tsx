'use client';

import React from 'react';
import Link from 'next/link';
import { Bookmark, Calendar, MapPin, Users, Video } from 'lucide-react';
import { EventSummary } from '@/lib/types';
import { formatEventDate, formatPrice } from '@/lib/api';

interface EventCardProps {
  event: EventSummary;
  onToggleBookmark?: (eventId: string) => void;
}

export function EventCard({ event, onToggleBookmark }: EventCardProps) {
  const fillPct = Math.min(100, Math.round((event.confirmedCount / Math.max(1, event.maxCapacity)) * 100));

  return (
    <article className="ep-surface-interactive group flex flex-col overflow-hidden rounded-2xl">
      <div className="relative aspect-[16/9] w-full overflow-hidden" style={{ backgroundColor: 'var(--ep-surface-2)' }}>
        <Link href={`/events/${event.slug}`} className="block h-full w-full">
          {event.coverImage ? (
            <img
              src={event.coverImage}
              alt={event.title}
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold opacity-30">
              EventPulse
            </div>
          )}
        </Link>

        {/* Top badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span
            className="rounded-md px-2.5 py-1 text-xs font-bold uppercase tracking-wide backdrop-blur-md"
            style={{
              backgroundColor: 'rgba(11, 13, 18, 0.78)',
              color: '#f5f6f8',
            }}
          >
            {event.category}
          </span>
          {event.isCancelled && (
            <span
              className="rounded-md px-2.5 py-1 text-xs font-bold uppercase text-white"
              style={{ backgroundColor: 'var(--ep-accent)' }}
            >
              Cancelled
            </span>
          )}
          {!event.isCancelled && event.isSoldOut && (
            <span
              className="rounded-md px-2.5 py-1 text-xs font-bold uppercase text-white"
              style={{ backgroundColor: 'var(--ep-amber)' }}
            >
              Waitlist Open
            </span>
          )}
        </div>

        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <span
            className="rounded-md px-2.5 py-1 font-mono text-xs font-bold"
            style={{
              backgroundColor: event.priceCents === 0 ? 'var(--ep-primary)' : 'rgba(11, 13, 18, 0.84)',
              color: event.priceCents === 0 ? 'var(--ep-primary-ink)' : '#ffffff',
            }}
          >
            {formatPrice(event.priceCents, event.currency)}
          </span>
          {onToggleBookmark && (
            <button
              type="button"
              onClick={() => onToggleBookmark(event.id)}
              aria-label={event.isSaved ? 'Remove bookmark' : 'Save event'}
              className="flex h-7 w-7 items-center justify-center rounded-md backdrop-blur-md transition-colors"
              style={{
                backgroundColor: event.isSaved ? 'var(--ep-primary)' : 'rgba(11, 13, 18, 0.76)',
                color: event.isSaved ? 'var(--ep-primary-ink)' : '#ffffff',
              }}
            >
              <Bookmark className="h-3.5 w-3.5" fill={event.isSaved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
          <span className="flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--ep-primary)' }} />
            {formatEventDate(event.date)}
          </span>
          <span className="truncate">{event.organization.name}</span>
        </div>

        <Link href={`/events/${event.slug}`} className="mt-2.5 block">
          <h3 className="line-clamp-2 font-display text-lg font-bold leading-snug tracking-tight transition-colors group-hover:text-[var(--ep-primary)]">
            {event.title}
          </h3>
        </Link>

        <div className="mt-2.5 flex items-center gap-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          {event.isOnline ? (
            <>
              <Video className="h-4 w-4 shrink-0" style={{ color: 'var(--ep-primary)' }} />
              <span className="truncate">Remote · {event.venue}</span>
            </>
          ) : (
            <>
              <MapPin className="h-4 w-4 shrink-0" style={{ color: 'var(--ep-text-muted)' }} />
              <span className="truncate">
                {event.city} · {event.venue}
              </span>
            </>
          )}
        </div>

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
            <span className="flex items-center gap-1.5" style={{ color: 'var(--ep-text-secondary)' }}>
              <Users className="h-3.5 w-3.5" />
              {event.confirmedCount} / {event.maxCapacity} seats
            </span>
            {event.isGoing ? (
              <span style={{ color: 'var(--ep-primary)' }}>Going</span>
            ) : event.waitlistPosition ? (
              <span style={{ color: 'var(--ep-amber)' }}>Waitlist #{event.waitlistPosition}</span>
            ) : (
              <span style={{ color: 'var(--ep-text-muted)' }}>{event.spotsRemaining} left</span>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--ep-surface-3)' }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${fillPct}%`,
                backgroundColor: event.isSoldOut ? 'var(--ep-amber)' : 'var(--ep-primary)',
              }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}
