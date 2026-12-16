'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  Check,
  MapPin,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { apiFetch, formatEventDate, formatPrice } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { EventSummary, PlanDefinition } from '@/lib/types';
import { EventCard } from '@/components/EventCard';

interface HomeResponse {
  featured: EventSummary | null;
  trending: EventSummary[];
  categories: Array<{ category: string; count: number }>;
  stats: { activeEvents: number; workspaces: number; rsvps: number };
}

function CountdownStrip({ targetIso }: { targetIso: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);

  return (
    <div className="grid grid-cols-4 gap-2 font-mono tabular-nums">
      {[
        { label: 'Days', val: days },
        { label: 'Hrs', val: hours },
        { label: 'Min', val: mins },
        { label: 'Sec', val: secs },
      ].map((cell) => (
        <div
          key={cell.label}
          className="rounded-lg border px-2.5 py-2 text-center"
          style={{ backgroundColor: 'var(--ep-surface-2)', borderColor: 'var(--ep-border)' }}
        >
          <div className="text-lg font-bold leading-none">{String(cell.val).padStart(2, '0')}</div>
          <div className="mt-1 text-[10px] uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
            {cell.label}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loginDemo } = useAuth();
  const { toast } = useToast();

  const { data: home, isLoading } = useQuery<HomeResponse>({
    queryKey: ['events-home', user?.id],
    queryFn: () => apiFetch<HomeResponse>('/events/home'),
  });

  const { data: plans } = useQuery<PlanDefinition[]>({
    queryKey: ['org-plans'],
    queryFn: () => apiFetch<PlanDefinition[]>('/organizations/plans'),
  });

  const handleBookmark = async (eventId: string) => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(`/events/${eventId}/bookmark`, { method: 'POST' });
      toast(res.saved ? 'Saved to your bookmarks.' : 'Removed from bookmarks.', 'success');
      queryClient.invalidateQueries({ queryKey: ['events-home'] });
    } catch (err: any) {
      toast(err.message || 'Could not update bookmark.', 'error');
    }
  };

  const featured = home?.featured;

  return (
    <div>
      {/* Editorial Split Hero */}
      <section
        className="border-b"
        style={{
          backgroundColor: 'var(--ep-bg-subtle)',
          borderColor: 'var(--ep-border)',
        }}
      >
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:py-20 lg:px-8">
          <div>
            <h1 className="font-display text-4xl font-extrabold leading-[1.06] tracking-[-0.03em] sm:text-5xl lg:text-[3.5rem]">
              Run technical events with seat-hold precision and Stripe billing.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed sm:text-lg" style={{ color: 'var(--ep-text-secondary)' }}>
              EventPulse unifies multi-tenant organizer workspaces, concurrency-safe free and paid ticketing,
              FIFO waitlists, live Q&amp;A threads, and transactional email delivery in one global SaaS platform.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/events" className="ep-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm">
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={user ? '/workspaces' : '/auth/register'}
                className="ep-btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm"
              >
                Launch a Workspace
              </Link>
            </div>

            {/* Live Platform Telemetry Strip */}
            <div
              className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t pt-6 tabular-nums"
              style={{ borderColor: 'var(--ep-border)' }}
            >
              <div>
                <div className="font-mono text-2xl font-bold">{home?.stats.activeEvents ?? '—'}</div>
                <div className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ep-text-muted)' }}>
                  Live Events
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold">{home?.stats.workspaces ?? '—'}</div>
                <div className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ep-text-muted)' }}>
                  Workspaces
                </div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold">{home?.stats.rsvps ?? '—'}</div>
                <div className="mt-0.5 text-xs font-medium" style={{ color: 'var(--ep-text-muted)' }}>
                  Confirmed Seats
                </div>
              </div>
            </div>

            {!user && (
              <div className="mt-7 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
                  Instant demo access:
                </span>
                {(['admin', 'organizer', 'moderator', 'member'] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => loginDemo(role)}
                    className="rounded-md border px-2.5 py-1 font-semibold capitalize transition-colors hover:border-[var(--ep-primary)]"
                    style={{
                      backgroundColor: 'var(--ep-surface)',
                      borderColor: 'var(--ep-border-strong)',
                      color: 'var(--ep-text)',
                    }}
                  >
                    {role}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Featured Live Event Spotlight */}
          <div>
            {isLoading ? (
              <div className="ep-surface h-96 animate-pulse rounded-2xl" />
            ) : featured ? (
              <div className="ep-surface overflow-hidden rounded-2xl">
                <div className="relative aspect-[16/9] w-full overflow-hidden">
                  <img
                    src={featured.coverImage || ''}
                    alt={featured.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 text-white">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="uppercase tracking-wider">{featured.organization.name}</span>
                      <span className="rounded bg-emerald-500 px-2 py-0.5 font-mono font-bold text-slate-950">
                        {formatPrice(featured.priceCents, featured.currency)}
                      </span>
                    </div>
                    <Link href={`/events/${featured.slug}`}>
                      <h2 className="mt-1.5 font-display text-xl font-bold leading-snug hover:underline">
                        {featured.title}
                      </h2>
                    </Link>
                  </div>
                </div>
                <div className="space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
                      {formatEventDate(featured.date)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-4 w-4" style={{ color: 'var(--ep-text-muted)' }} />
                      {featured.city}
                    </span>
                    <span className="flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums">
                      <Users className="h-3.5 w-3.5" />
                      {featured.confirmedCount}/{featured.maxCapacity}
                    </span>
                  </div>

                  <CountdownStrip targetIso={featured.date} />

                  <Link
                    href={`/events/${featured.slug}`}
                    className="ep-btn-primary flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
                  >
                    <Ticket className="h-4 w-4" />
                    Reserve Seat
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Category Tracks Strip */}
      {home && home.categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold tracking-tight">Browse by Track</h2>
            <Link
              href="/events"
              className="flex items-center gap-1 text-sm font-semibold"
              style={{ color: 'var(--ep-primary)' }}
            >
              View all events
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {home.categories.map((cat) => (
              <Link
                key={cat.category}
                href={`/events?category=${encodeURIComponent(cat.category)}`}
                className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold capitalize transition-colors hover:border-[var(--ep-primary)]"
                style={{
                  backgroundColor: 'var(--ep-surface)',
                  borderColor: 'var(--ep-border)',
                }}
              >
                <span>{cat.category}</span>
                <span
                  className="rounded-md px-1.5 py-0.5 font-mono text-xs tabular-nums"
                  style={{ backgroundColor: 'var(--ep-surface-2)', color: 'var(--ep-text-muted)' }}
                >
                  {cat.count}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Events Grid */}
      <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Upcoming Sessions &amp; Conferences
            </h2>
            <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
              Real-time seat availability, automatic waitlist promotion, and instant QR boarding passes.
            </p>
          </div>
        </div>

        <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {home?.trending.map((ev) => (
            <EventCard key={ev.id} event={ev} onToggleBookmark={handleBookmark} />
          ))}
        </div>
      </section>

      {/* Multi-Tenant SaaS Workspace Plans */}
      {plans && plans.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Transparent SaaS Plans for Organizer Workspaces
            </h2>
            <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--ep-text-secondary)' }}>
              Start hosting community sessions for free, then scale capacity, team permissions, and lower
              Stripe ticketing fees as your organization grows.
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {plans.map((p) => {
              const highlighted = p.plan === 'PRO';
              return (
                <div
                  key={p.plan}
                  className="ep-surface flex flex-col rounded-2xl p-6"
                  style={{
                    borderColor: highlighted ? 'var(--ep-primary-border)' : 'var(--ep-border)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xl font-bold">{p.name}</h3>
                    {highlighted && (
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--ep-primary-soft)',
                          color: 'var(--ep-primary)',
                        }}
                      >
                        <Sparkles className="h-3 w-3" />
                        Most Popular
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1 font-mono tabular-nums">
                    <span className="text-3xl font-bold">${p.monthlyPriceCents / 100}</span>
                    <span className="text-sm" style={{ color: 'var(--ep-text-muted)' }}>
                      /month
                    </span>
                  </div>
                  <ul className="mt-6 flex-1 space-y-2.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
                    {p.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--ep-primary)' }} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={user ? '/workspaces' : '/auth/register'}
                    className={`mt-7 flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm ${
                      highlighted ? 'ep-btn-primary' : 'ep-btn-secondary'
                    }`}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {p.monthlyPriceCents === 0 ? 'Start Free Workspace' : `Choose ${p.name}`}
                  </Link>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
