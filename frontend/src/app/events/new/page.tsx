'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Calendar, MapPin, Users, Video } from 'lucide-react';
import { apiFetch, formatPrice } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { EventSummary } from '@/lib/types';

const COVER_PRESETS = [
  {
    label: 'Conference Hall',
    url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80',
  },
  {
    label: 'Workshop Studio',
    url: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1400&q=80',
  },
  {
    label: 'Tech Keynote',
    url: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1400&q=80',
  },
  {
    label: 'AI Lab',
    url: 'https://images.unsplash.com/photo-1591115765373-5207764f72e7?auto=format&fit=crop&w=1400&q=80',
  },
];

export default function NewEventPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { toast } = useToast();

  const manageableOrgs = (user?.organizations || []).filter(
    (o) => o.orgRole === 'OWNER' || o.orgRole === 'ADMIN' || user?.roles.includes('ADMIN'),
  );

  const defaultDate = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16);

  const [organizationId, setOrganizationId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('backend');
  const [level, setLevel] = useState('Intermediate');
  const [tags, setTags] = useState('nestjs, typescript, architecture');
  const [date, setDate] = useState(defaultDate);
  const [city, setCity] = useState('San Francisco');
  const [venue, setVenue] = useState('Mission Bay Conference Studio');
  const [isOnline, setIsOnline] = useState(false);
  const [meetingUrl, setMeetingUrl] = useState('');
  const [priceDollars, setPriceDollars] = useState('0');
  const [currency, setCurrency] = useState('usd');
  const [maxCapacity, setMaxCapacity] = useState('50');
  const [coverImage, setCoverImage] = useState(COVER_PRESETS[0].url);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!organizationId && manageableOrgs.length > 0) {
      setOrganizationId(manageableOrgs[0].id);
    }
  }, [manageableOrgs, organizationId]);

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-12">Loading editor...</div>;
  }

  const isOrganizer = user && (user.roles.includes('ORGANIZER') || user.roles.includes('ADMIN'));
  if (!user || !isOrganizer) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Organizer Access Required</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Sign in as an Organizer or create a free SaaS workspace to publish events.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/workspaces" className="ep-btn-primary px-5 py-2.5 text-sm">
            Create Workspace
          </Link>
          <Link href="/auth/login" className="ep-btn-secondary px-5 py-2.5 text-sm">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const priceCents = Math.max(0, Math.round(Number(priceDollars || 0) * 100));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) {
      toast('Create or select a workspace first.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const created = await apiFetch<EventSummary>('/events', {
        method: 'POST',
        body: JSON.stringify({
          organizationId,
          title,
          description,
          category,
          level,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          date: new Date(date).toISOString(),
          city: isOnline ? 'Remote' : city,
          venue,
          isOnline,
          meetingUrl: isOnline ? meetingUrl : undefined,
          coverImage,
          priceCents,
          currency,
          maxCapacity: Number(maxCapacity) || 50,
        }),
      });
      toast('Event published live!', 'success');
      router.push(`/events/${created.slug}`);
    } catch (err: any) {
      toast(err.message || 'Could not publish event.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">Host a New Event</h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Configure ticketing, capacity limits, and venue details with a real-time card preview.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
        <form onSubmit={handleSubmit} className="ep-surface space-y-5 rounded-2xl p-6 sm:p-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Workspace
              </label>
              <select
                required
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 text-sm"
              >
                {manageableOrgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.plan} · max {o.maxAttendeesPerEvent} seats)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Category Track
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 text-sm capitalize"
              >
                {['backend', 'frontend', 'ai', 'devops', 'security', 'design', 'mobile', 'data'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Event Title
            </label>
            <input
              required
              minLength={4}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Production NestJS & Stripe Billing Workshop"
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Description
            </label>
            <textarea
              required
              minLength={16}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the agenda, target engineering audience, and key takeaways..."
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Start Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Skill Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 text-sm"
              >
                {['All Levels', 'Beginner', 'Intermediate', 'Advanced'].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <input
              id="online-toggle"
              type="checkbox"
              checked={isOnline}
              onChange={(e) => setIsOnline(e.target.checked)}
              className="h-4 w-4 accent-[var(--ep-primary)]"
            />
            <label htmlFor="online-toggle" className="text-sm font-semibold">
              Online / Remote Live Event
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {!isOnline && (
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
            )}
            <div className={isOnline ? 'sm:col-span-2' : ''}>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                {isOnline ? 'Virtual Stage Name' : 'Venue Address'}
              </label>
              <input
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {isOnline && (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Meeting / Stream URL (visible only to confirmed attendees)
              </label>
              <input
                value={meetingUrl}
                onChange={(e) => setMeetingUrl(e.target.value)}
                placeholder="https://meet.eventpulse.app/my-session"
                className="ep-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Ticket Price (0 = Free)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={priceDollars}
                onChange={(e) => setPriceDollars(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 font-mono text-sm uppercase"
              >
                <option value="usd">USD</option>
                <option value="eur">EUR</option>
                <option value="gbp">GBP</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                Max Capacity
              </label>
              <input
                type="number"
                min="1"
                max="5000"
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                className="ep-input w-full px-3.5 py-2.5 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Tags (comma separated)
            </label>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Cover Photography
            </label>
            <div className="mb-2 flex flex-wrap gap-2">
              {COVER_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setCoverImage(p.url)}
                  className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                  style={{
                    borderColor: coverImage === p.url ? 'var(--ep-primary)' : 'var(--ep-border)',
                    color: coverImage === p.url ? 'var(--ep-primary)' : 'var(--ep-text-secondary)',
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <input
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              placeholder="https://..."
              className="ep-input w-full px-3.5 py-2 text-xs font-mono"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="ep-btn-primary w-full py-3 text-sm"
            >
              {submitting ? 'Publishing Event...' : 'Publish Event'}
            </button>
          </div>
        </form>

        {/* Live Luma-Style Preview Panel */}
        <aside className="sticky top-24 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
            Live Discovery Card Preview
          </div>
          <div className="ep-surface overflow-hidden rounded-2xl">
            <div className="relative aspect-[16/9] w-full overflow-hidden" style={{ backgroundColor: 'var(--ep-surface-2)' }}>
              {coverImage && <img src={coverImage} alt="Preview" className="h-full w-full object-cover" />}
              <span
                className="absolute left-3 top-3 rounded-md px-2.5 py-1 text-xs font-bold uppercase text-white"
                style={{ backgroundColor: 'rgba(11,13,18,0.8)' }}
              >
                {category}
              </span>
              <span
                className="absolute right-3 top-3 rounded-md px-2.5 py-1 font-mono text-xs font-bold"
                style={{
                  backgroundColor: priceCents === 0 ? 'var(--ep-primary)' : 'rgba(11,13,18,0.85)',
                  color: priceCents === 0 ? 'var(--ep-primary-ink)' : '#ffffff',
                }}
              >
                {formatPrice(priceCents, currency)}
              </span>
            </div>
            <div className="p-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
                <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--ep-primary)' }} />
                {date ? new Date(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : 'Select date'}
              </div>
              <h2 className="mt-2 font-display text-xl font-bold leading-snug">
                {title.trim() || 'Your Event Title Appears Here'}
              </h2>
              <div className="mt-2 flex items-center gap-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
                {isOnline ? <Video className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
                <span>
                  {isOnline ? 'Remote' : city || 'City'} · {venue || 'Venue'}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs font-semibold tabular-nums" style={{ borderColor: 'var(--ep-border)' }}>
                <span className="flex items-center gap-1.5" style={{ color: 'var(--ep-text-secondary)' }}>
                  <Users className="h-3.5 w-3.5" />
                  1 / {maxCapacity || 50} seats
                </span>
                <span style={{ color: 'var(--ep-primary)' }}>{level}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
