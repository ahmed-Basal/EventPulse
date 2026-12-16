'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { useToast } from '@/lib/providers';
import { EventSummary } from '@/lib/types';

export default function EditEventPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: event, isLoading } = useQuery<EventSummary>({
    queryKey: ['event-edit', params.slug],
    queryFn: () => apiFetch<EventSummary>(`/events/${params.slug}`),
  });

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [venue, setVenue] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('50');
  const [priceDollars, setPriceDollars] = useState('0');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!event) return;
    setTitle(event.title);
    setDescription(event.description);
    setCity(event.city);
    setVenue(event.venue);
    setMaxCapacity(String(event.maxCapacity));
    setPriceDollars(String(event.priceCents / 100));
  }, [event]);

  if (isLoading || !event) {
    return <div className="mx-auto max-w-3xl px-4 py-12">Loading event editor...</div>;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch(`/events/${event.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title,
          description,
          city,
          venue,
          maxCapacity: Number(maxCapacity),
          priceCents: Math.round(Number(priceDollars || 0) * 100),
        }),
      });
      toast('Event updated successfully.', 'success');
      queryClient.invalidateQueries({ queryKey: ['event-detail', params.slug] });
      router.push(`/events/${event.slug}`);
    } catch (err: any) {
      toast(err.message || 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Edit Event</h1>
      <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
        Capacity adjustments are validated atomically against confirmed attendees and active checkout holds.
      </p>

      <form onSubmit={handleSave} className="ep-surface mt-6 space-y-5 rounded-2xl p-6 sm:p-8">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
            Title
          </label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="ep-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
            Description
          </label>
          <textarea
            required
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="ep-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              City
            </label>
            <input
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Venue
            </label>
            <input
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Ticket Price (USD)
            </label>
            <input
              type="number"
              min="0"
              value={priceDollars}
              onChange={(e) => setPriceDollars(e.target.value)}
              className="ep-input w-full px-3.5 py-2.5 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Max Capacity (current attendees: {event.confirmedCount})
            </label>
            <input
              type="number"
              min={event.confirmedCount}
              value={maxCapacity}
              onChange={(e) => setMaxCapacity(e.target.value)}
              className="ep-input w-full px-3.5 py-2.5 font-mono text-sm"
            />
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={saving} className="ep-btn-primary px-6 py-2.5 text-sm">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="ep-btn-secondary px-5 py-2.5 text-sm"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
