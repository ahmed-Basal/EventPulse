'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, Map as MapIcon, Search, SlidersHorizontal } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { EventSummary } from '@/lib/types';
import { EventCard } from '@/components/EventCard';
import { EventMap } from '@/components/EventMap';

const CATEGORIES = ['all', 'backend', 'frontend', 'ai', 'devops', 'security', 'design', 'mobile', 'data'];

interface EventsResponse {
  items: EventSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  cities: string[];
}

function EventsExplorerInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [city, setCity] = useState(searchParams.get('city') || 'all');
  const [price, setPrice] = useState<'all' | 'free' | 'paid'>('all');
  const [scope, setScope] = useState<'all' | 'going' | 'hosting' | 'saved'>('all');
  const [sort, setSort] = useState<'date' | 'popular' | 'price_asc' | 'newest'>('date');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [page, setPage] = useState(1);

  const qs = new URLSearchParams();
  if (q.trim()) qs.set('q', q.trim());
  if (category !== 'all') qs.set('category', category);
  if (city !== 'all') qs.set('city', city);
  if (price !== 'all') qs.set('price', price);
  if (scope !== 'all') qs.set('scope', scope);
  qs.set('sort', sort);
  qs.set('page', String(page));

  const { data, isLoading, isError } = useQuery<EventsResponse>({
    queryKey: ['events-list', qs.toString(), user?.id],
    queryFn: () => apiFetch<EventsResponse>(`/events?${qs.toString()}`),
  });

  const handleToggleBookmark = async (eventId: string) => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(`/events/${eventId}/bookmark`, { method: 'POST' });
      toast(res.saved ? 'Event saved to bookmarks.' : 'Removed from bookmarks.', 'success');
      queryClient.invalidateQueries({ queryKey: ['events-list'] });
    } catch (err: any) {
      toast(err.message || 'Could not update bookmark.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            Explore Events
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
            Filter by track, city, ticket tier, or switch to the interactive venue map.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border p-1"
          style={{ backgroundColor: 'var(--ep-surface-2)', borderColor: 'var(--ep-border)' }}
        >
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors"
            style={{
              backgroundColor: viewMode === 'grid' ? 'var(--ep-surface)' : 'transparent',
              color: viewMode === 'grid' ? 'var(--ep-text)' : 'var(--ep-text-muted)',
            }}
          >
            <LayoutGrid className="h-4 w-4" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className="flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors"
            style={{
              backgroundColor: viewMode === 'map' ? 'var(--ep-surface)' : 'transparent',
              color: viewMode === 'map' ? 'var(--ep-text)' : 'var(--ep-text-muted)',
            }}
          >
            <MapIcon className="h-4 w-4" />
            Map
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="ep-surface mt-6 space-y-4 rounded-2xl p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_170px_150px_170px]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--ep-text-muted)' }}
            />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search titles, cities, venues, or tags..."
              className="ep-input w-full py-2.5 pl-10 pr-4 text-sm"
            />
          </div>

          <select
            aria-label="Filter by city"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
            }}
            className="ep-input px-3 py-2.5 text-sm"
          >
            <option value="all">All Cities</option>
            {data?.cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by price"
            value={price}
            onChange={(e) => {
              setPrice(e.target.value as any);
              setPage(1);
            }}
            className="ep-input px-3 py-2.5 text-sm"
          >
            <option value="all">All Pricing</option>
            <option value="free">Free RSVP</option>
            <option value="paid">Paid Tickets</option>
          </select>

          <select
            aria-label="Sort events"
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
            className="ep-input px-3 py-2.5 text-sm"
          >
            <option value="date">Soonest First</option>
            <option value="popular">Most Popular</option>
            <option value="price_asc">Lowest Price</option>
            <option value="newest">Recently Added</option>
          </select>
        </div>

        {/* Category Pills + Scope Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setPage(1);
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-colors"
                style={{
                  backgroundColor: category === cat ? 'var(--ep-primary)' : 'var(--ep-surface-2)',
                  color: category === cat ? 'var(--ep-primary-ink)' : 'var(--ep-text-secondary)',
                }}
              >
                {cat === 'all' ? 'All Tracks' : cat}
              </button>
            ))}
          </div>

          {user && (
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" style={{ color: 'var(--ep-text-muted)' }} />
              {(['all', 'going', 'hosting', 'saved'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    setScope(sc);
                    setPage(1);
                  }}
                  className="rounded-md px-2.5 py-1 text-xs font-semibold capitalize"
                  style={{
                    backgroundColor: scope === sc ? 'var(--ep-primary-soft)' : 'transparent',
                    color: scope === sc ? 'var(--ep-primary)' : 'var(--ep-text-muted)',
                  }}
                >
                  {sc}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Results Header */}
      <div className="mt-6 flex items-center justify-between text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
        <span className="tabular-nums">
          {data ? `Showing ${data.items.length} of ${data.total} events` : 'Loading events...'}
        </span>
      </div>

      {/* Content */}
      <div className="mt-4">
        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="ep-surface h-80 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : isError ? (
          <div className="ep-surface rounded-2xl p-10 text-center">
            <p className="font-semibold" style={{ color: 'var(--ep-accent)' }}>
              Could not load events. Ensure the NestJS API is running on port 4000.
            </p>
          </div>
        ) : data && data.items.length === 0 ? (
          <div className="ep-surface rounded-2xl p-12 text-center">
            <p className="font-display text-lg font-bold">No matching events found</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
              Try clearing a city, track, or pricing filter to see more upcoming sessions.
            </p>
            <button
              type="button"
              onClick={() => {
                setQ('');
                setCategory('all');
                setCity('all');
                setPrice('all');
                setScope('all');
              }}
              className="ep-btn-secondary mt-4 px-4 py-2 text-sm"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === 'map' ? (
          <EventMap events={data?.items || []} height="540px" />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data?.items.map((ev) => (
              <EventCard key={ev.id} event={ev} onToggleBookmark={handleToggleBookmark} />
            ))}
          </div>
        )}
      </div>

      {data && data.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="ep-btn-secondary px-4 py-2 text-sm disabled:opacity-40"
          >
            Previous
          </button>
          <span className="px-3 font-mono text-sm tabular-nums">
            Page {page} / {data.totalPages}
          </span>
          <button
            type="button"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="ep-btn-secondary px-4 py-2 text-sm disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-12">Loading events...</div>}>
      <EventsExplorerInner />
    </Suspense>
  );
}
