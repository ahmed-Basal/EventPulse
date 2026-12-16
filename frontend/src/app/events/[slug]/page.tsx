'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  MapPin,
  MessageSquare,
  Pin,
  QrCode,
  Send,
  Trash2,
  Users,
  Video,
  XCircle,
} from 'lucide-react';
import { WS_BASE, apiFetch, formatEventDate, formatEventTime, formatPrice, getInitials } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { CommentItem, EventSummary } from '@/lib/types';
import { EventMap } from '@/components/EventMap';

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();

  const [commentBody, setCommentBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [checkInInput, setCheckInInput] = useState('');
  const [checkInBusy, setCheckInBusy] = useState(false);

  const { data: event, isLoading, isError } = useQuery<EventSummary>({
    queryKey: ['event-detail', params.slug, user?.id],
    queryFn: () => apiFetch<EventSummary>(`/events/${params.slug}`),
  });

  const { data: comments = [] } = useQuery<CommentItem[]>({
    queryKey: ['event-comments', event?.id],
    enabled: Boolean(event?.id),
    queryFn: () => apiFetch<CommentItem[]>(`/events/${event!.id}/comments`),
  });

  // Live Socket.IO room subscription for real-time Q&A updates
  useEffect(() => {
    if (!event?.id) return;
    const socket = io(`${WS_BASE}/comments`, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
    socket.emit('joinEvent', { eventId: event.id });

    socket.on('commentCreated', () => {
      queryClient.invalidateQueries({ queryKey: ['event-comments', event.id] });
    });
    socket.on('commentDeleted', () => {
      queryClient.invalidateQueries({ queryKey: ['event-comments', event.id] });
    });

    return () => {
      socket.emit('leaveEvent', { eventId: event.id });
      socket.disconnect();
    };
  }, [event?.id, queryClient]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="ep-surface h-96 animate-pulse rounded-2xl" />
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Event not found</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          This session may have been removed or its URL changed.
        </p>
        <Link href="/events" className="ep-btn-primary mt-6 inline-flex px-5 py-2.5 text-sm">
          Back to Explore
        </Link>
      </div>
    );
  }

  const isHostOrAdmin = Boolean(
    user && (event.host.id === user.id || user.roles.includes('ADMIN')),
  );
  const canPinComment = Boolean(
    user && (isHostOrAdmin || user.roles.includes('MODERATOR') || user.roles.includes('SPEAKER')),
  );
  const canDeleteAnyComment = Boolean(
    user && (isHostOrAdmin || user.roles.includes('MODERATOR')),
  );
  const canCheckInDoor = Boolean(
    user && (isHostOrAdmin || user.roles.includes('CHECKIN_STAFF')),
  );

  const handleRsvp = async () => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    setActionBusy(true);
    try {
      const res = await apiFetch<{ outcome: string }>(`/events/${event.id}/rsvp`, { method: 'POST' });
      const msgMap: Record<string, string> = {
        JOINED: 'Seat confirmed! You are registered for this event.',
        LEFT: 'Attendance cancelled. Waitlisted attendees are notified automatically.',
        WAITLISTED: 'You have been added to the FIFO waitlist.',
        LEFT_WAITLIST: 'Removed from waitlist.',
      };
      toast(msgMap[res.outcome] || 'RSVP updated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['event-detail', params.slug] });
    } catch (err: any) {
      toast(err.message || 'RSVP action failed.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handlePaidCheckout = async () => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    setActionBusy(true);
    try {
      const res = await apiFetch<{ checkoutUrl: string; provider: string }>('/payments/checkout', {
        method: 'POST',
        body: JSON.stringify({ eventId: event.id, quantity: 1 }),
      });
      if (res.checkoutUrl) {
        if (res.checkoutUrl.startsWith('http://localhost:3000')) {
          router.push(res.checkoutUrl.replace('http://localhost:3000', ''));
        } else {
          window.location.href = res.checkoutUrl;
        }
      }
    } catch (err: any) {
      toast(err.message || 'Could not start Stripe checkout.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleCancel = async () => {
    setActionBusy(true);
    try {
      await apiFetch(`/events/${event.id}/cancel`, { method: 'POST' });
      toast(event.isCancelled ? 'Event restored.' : 'Event cancelled and attendees notified.', 'success');
      queryClient.invalidateQueries({ queryKey: ['event-detail', params.slug] });
    } catch (err: any) {
      toast(err.message || 'Could not toggle cancellation.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!window.confirm(`Delete "${event.title}" permanently?`)) return;
    try {
      await apiFetch(`/events/${event.id}`, { method: 'DELETE' });
      toast('Event deleted.', 'success');
      router.push('/events');
    } catch (err: any) {
      toast(err.message || 'Could not delete event.', 'error');
    }
  };

  const handleBookmark = async () => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(`/events/${event.id}/bookmark`, { method: 'POST' });
      toast(res.saved ? 'Saved to bookmarks.' : 'Removed from bookmarks.', 'success');
      queryClient.invalidateQueries({ queryKey: ['event-detail', params.slug] });
    } catch (err: any) {
      toast(err.message || 'Bookmark failed.', 'error');
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/auth/login');
      return;
    }
    if (!commentBody.trim()) return;
    setSubmittingComment(true);
    try {
      await apiFetch(`/events/${event.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: commentBody }),
      });
      setCommentBody('');
      queryClient.invalidateQueries({ queryKey: ['event-comments', event.id] });
    } catch (err: any) {
      toast(err.message || 'Failed to post comment.', 'error');
    } finally {
      setSubmittingComment(false);
    }
  };

  const handlePinComment = async (commentId: string) => {
    try {
      await apiFetch(`/comments/${commentId}/pin`, { method: 'PATCH' });
      queryClient.invalidateQueries({ queryKey: ['event-comments', event.id] });
    } catch (err: any) {
      toast(err.message || 'Could not update pin state.', 'error');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await apiFetch(`/comments/${commentId}`, { method: 'DELETE' });
      queryClient.invalidateQueries({ queryKey: ['event-comments', event.id] });
      toast('Comment removed.', 'info');
    } catch (err: any) {
      toast(err.message || 'Could not delete comment.', 'error');
    }
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInInput.trim()) return;
    setCheckInBusy(true);
    try {
      const res = await apiFetch<{ attendee: { displayName: string }; checkInCode: string }>('/payments/checkin', {
        method: 'POST',
        body: JSON.stringify({ checkInCode: checkInInput.trim() }),
      });
      toast(`Checked in ${res.attendee.displayName} (${res.checkInCode})`, 'success');
      setCheckInInput('');
      queryClient.invalidateQueries({ queryKey: ['event-detail', params.slug] });
    } catch (err: any) {
      toast(err.message || 'Check-in failed.', 'error');
    } finally {
      setCheckInBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/events"
        className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
        style={{ color: 'var(--ep-text-secondary)' }}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Explore
      </Link>

      {/* Main Split Layout */}
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Left Column: Hero, Description, Venue Map, Live Q&A */}
        <div className="space-y-8">
          <div className="ep-surface overflow-hidden rounded-2xl">
            {event.coverImage && (
              <div className="relative aspect-[16/8] w-full overflow-hidden">
                <img src={event.coverImage} alt={event.title} className="h-full w-full object-cover" />
              </div>
            )}
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wide">
                <span
                  className="rounded-md px-2.5 py-1"
                  style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
                >
                  {event.category}
                </span>
                <span
                  className="rounded-md px-2.5 py-1"
                  style={{ backgroundColor: 'var(--ep-surface-2)', color: 'var(--ep-text-secondary)' }}
                >
                  {event.level}
                </span>
                {event.isCancelled && (
                  <span className="rounded-md px-2.5 py-1 text-white" style={{ backgroundColor: 'var(--ep-accent)' }}>
                    Event Cancelled
                  </span>
                )}
              </div>

              <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                {event.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
                  {formatEventDate(event.date)} · {formatEventTime(event.date)}
                </span>
                <span className="flex items-center gap-1.5">
                  {event.isOnline ? (
                    <Video className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
                  ) : (
                    <MapPin className="h-4 w-4" />
                  )}
                  {event.venue}, {event.city}
                </span>
              </div>

              <p className="mt-6 max-w-prose whitespace-pre-line text-base leading-relaxed" style={{ color: 'var(--ep-text-secondary)' }}>
                {event.description}
              </p>

              {event.tags.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {event.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg px-2.5 py-1 font-mono text-xs"
                      style={{ backgroundColor: 'var(--ep-surface-2)', color: 'var(--ep-text-muted)' }}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Venue Map */}
          {!event.isOnline && (
            <section>
              <h2 className="mb-3 font-display text-xl font-bold">Venue Location</h2>
              <EventMap events={[event]} height="300px" />
            </section>
          )}

          {/* Live Q&A Section */}
          <section className="ep-surface rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold">
                <MessageSquare className="h-5 w-5" style={{ color: 'var(--ep-primary)' }} />
                Live Q&amp;A Thread
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums" style={{ color: 'var(--ep-text-muted)' }}>
                {comments.length} {comments.length === 1 ? 'post' : 'posts'}
              </span>
            </div>

            <form onSubmit={handlePostComment} className="mt-4 flex gap-2">
              <input
                type="text"
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                placeholder={user ? 'Ask the host a question or share a note...' : 'Sign in to join the live Q&A...'}
                className="ep-input flex-1 px-4 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={submittingComment || !commentBody.trim()}
                className="ep-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm"
              >
                <Send className="h-4 w-4" />
                Post
              </button>
            </form>

            <div className="mt-5 divide-y" style={{ borderColor: 'var(--ep-border)' }}>
              {comments.length === 0 ? (
                <p className="py-6 text-center text-sm" style={{ color: 'var(--ep-text-muted)' }}>
                  No questions yet. Start the discussion above.
                </p>
              ) : (
                comments.map((c) => {
                  const canDeleteThis = Boolean(user && (c.author.id === user.id || canDeleteAnyComment));
                  const isSpeaker = c.author.roles.includes('SPEAKER');
                  return (
                    <div key={c.id} className="py-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="flex h-8 w-8 items-center justify-center rounded-lg font-mono text-xs font-bold"
                            style={{ backgroundColor: 'var(--ep-surface-2)', color: 'var(--ep-text)' }}
                          >
                            {getInitials(c.author.displayName)}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <Link
                                href={`/profiles/${c.author.username}`}
                                className="text-sm font-bold hover:underline"
                              >
                                {c.author.displayName}
                              </Link>
                              {isSpeaker && (
                                <span
                                  className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase"
                                  style={{ backgroundColor: 'var(--ep-amber-soft)', color: 'var(--ep-amber)' }}
                                >
                                  Speaker
                                </span>
                              )}
                              {c.isPinned && (
                                <span
                                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
                                  style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
                                >
                                  <Pin className="h-2.5 w-2.5" />
                                  Pinned
                                </span>
                              )}
                            </div>
                            <div className="text-xs" style={{ color: 'var(--ep-text-muted)' }}>
                              {new Date(c.createdAt).toLocaleString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {canPinComment && (
                            <button
                              type="button"
                              onClick={() => handlePinComment(c.id)}
                              title={c.isPinned ? 'Unpin comment' : 'Pin comment'}
                              className="rounded-md p-1.5 transition-colors hover:opacity-80"
                              style={{ color: c.isPinned ? 'var(--ep-primary)' : 'var(--ep-text-muted)' }}
                            >
                              <Pin className="h-4 w-4" />
                            </button>
                          )}
                          {canDeleteThis && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              title="Delete comment"
                              className="rounded-md p-1.5 transition-colors hover:opacity-80"
                              style={{ color: 'var(--ep-accent)' }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-2.5 pl-10 text-sm leading-relaxed" style={{ color: 'var(--ep-text-secondary)' }}>
                        {c.body}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right Sidebar: Action Panel, Host Info, Organizer Check-In, Roster */}
        <aside className="space-y-6">
          {/* Primary Ticket / RSVP Action Card */}
          <div className="ep-surface rounded-2xl p-6">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-3xl font-extrabold tabular-nums">
                {formatPrice(event.priceCents, event.currency)}
              </span>
              <button
                type="button"
                onClick={handleBookmark}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                style={{
                  borderColor: event.isSaved ? 'var(--ep-primary-border)' : 'var(--ep-border)',
                  color: event.isSaved ? 'var(--ep-primary)' : 'var(--ep-text-secondary)',
                }}
              >
                <Bookmark className="h-3.5 w-3.5" fill={event.isSaved ? 'currentColor' : 'none'} />
                {event.isSaved ? 'Saved' : 'Save'}
              </button>
            </div>

            <div className="mt-4 space-y-1.5 text-sm tabular-nums" style={{ color: 'var(--ep-text-secondary)' }}>
              <div className="flex justify-between">
                <span>Confirmed seats</span>
                <span className="font-mono font-bold">
                  {event.confirmedCount} / {event.maxCapacity}
                </span>
              </div>
              {event.waitlistCount > 0 && (
                <div className="flex justify-between">
                  <span>Waitlist queue</span>
                  <span className="font-mono font-bold" style={{ color: 'var(--ep-amber)' }}>
                    {event.waitlistCount} waiting
                  </span>
                </div>
              )}
            </div>

            {/* Action CTA */}
            <div className="mt-6 space-y-2.5">
              {event.isCancelled ? (
                <div
                  className="rounded-xl p-3 text-center text-sm font-semibold"
                  style={{ backgroundColor: 'var(--ep-accent-soft)', color: 'var(--ep-accent)' }}
                >
                  Registration closed — event cancelled
                </div>
              ) : event.isHost ? (
                <div
                  className="rounded-xl p-3 text-center text-sm font-semibold"
                  style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
                >
                  You are hosting this session
                </div>
              ) : event.userTicket ? (
                <div className="space-y-2">
                  <div
                    className="flex items-center justify-between rounded-xl p-3 text-sm font-semibold"
                    style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
                  >
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" />
                      Ticket Confirmed
                    </span>
                    <span className="font-mono">{event.userTicket.checkInCode}</span>
                  </div>
                  <Link href="/tickets" className="ep-btn-secondary flex w-full justify-center py-2.5 text-sm">
                    Open QR Boarding Pass
                  </Link>
                </div>
              ) : event.priceCents > 0 ? (
                <button
                  type="button"
                  disabled={actionBusy || event.isSoldOut}
                  onClick={handlePaidCheckout}
                  className="ep-btn-primary flex w-full items-center justify-center gap-2 py-3 text-sm"
                >
                  <CreditCard className="h-4 w-4" />
                  {event.isSoldOut
                    ? 'Sold Out'
                    : actionBusy
                      ? 'Preparing Checkout...'
                      : `Buy Ticket — ${formatPrice(event.priceCents, event.currency)}`}
                </button>
              ) : event.isGoing ? (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleRsvp}
                  className="ep-btn-secondary flex w-full items-center justify-center gap-2 py-3 text-sm"
                >
                  Cancel Free RSVP
                </button>
              ) : event.waitlistPosition ? (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleRsvp}
                  className="ep-btn-secondary flex w-full items-center justify-center gap-2 py-3 text-sm"
                >
                  Leave Waitlist (Position #{event.waitlistPosition})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleRsvp}
                  className="ep-btn-primary flex w-full items-center justify-center gap-2 py-3 text-sm"
                >
                  {event.isSoldOut ? 'Join FIFO Waitlist' : 'Confirm Free Seat'}
                </button>
              )}

              {event.meetingUrl && (
                <a
                  href={event.meetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="ep-btn-secondary flex w-full items-center justify-center gap-2 py-2.5 text-sm"
                >
                  <Video className="h-4 w-4" />
                  Join Live Stream Link
                </a>
              )}
            </div>

            {/* Host / Admin Management Controls */}
            {isHostOrAdmin && (
              <div className="mt-5 space-y-2 border-t pt-5" style={{ borderColor: 'var(--ep-border)' }}>
                <Link
                  href={`/events/${event.slug}/edit`}
                  className="ep-btn-secondary flex w-full items-center justify-center gap-1.5 py-2 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Event Details
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleToggleCancel}
                    className="ep-btn-secondary flex items-center justify-center gap-1 py-2 text-xs"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {event.isCancelled ? 'Restore' : 'Cancel Event'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteEvent}
                    className="ep-btn-danger flex items-center justify-center gap-1 py-2 text-xs"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Organizer / Check-In Staff Door Check-In Tool */}
          {canCheckInDoor && event.priceCents > 0 && (
            <div className="ep-surface rounded-2xl p-5">
              <h3 className="flex items-center gap-2 font-display text-base font-bold">
                <QrCode className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
                Venue Door Check-In
              </h3>
              <p className="mt-1 text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
                Enter or scan an attendee&apos;s `EP-*` boarding pass code to verify entry.
              </p>
              <form onSubmit={handleCheckIn} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={checkInInput}
                  onChange={(e) => setCheckInInput(e.target.value)}
                  placeholder="EP-XXXX-XXXX"
                  className="ep-input flex-1 px-3 py-2 font-mono text-xs uppercase"
                />
                <button
                  type="submit"
                  disabled={checkInBusy || !checkInInput.trim()}
                  className="ep-btn-primary px-3.5 py-2 text-xs"
                >
                  Verify
                </button>
              </form>
            </div>
          )}

          {/* Host & Workspace Card */}
          <div className="ep-surface rounded-2xl p-5">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
              Hosted By
            </h3>
            <Link
              href={`/profiles/${event.host.username}`}
              className="mt-3 flex items-center gap-3 hover:opacity-90"
            >
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl font-mono text-sm font-bold"
                style={{ backgroundColor: 'var(--ep-primary)', color: 'var(--ep-primary-ink)' }}
              >
                {getInitials(event.host.displayName)}
              </span>
              <div>
                <div className="font-bold">{event.host.displayName}</div>
                <div className="text-xs" style={{ color: 'var(--ep-text-muted)' }}>
                  {event.organization.name} · {event.organization.plan} Workspace
                </div>
              </div>
            </Link>
          </div>

          {/* Attendee Roster */}
          <div className="ep-surface rounded-2xl p-5">
            <h3 className="flex items-center justify-between font-display text-base font-bold">
              <span className="flex items-center gap-2">
                <Users className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
                Attendees
              </span>
              <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--ep-text-muted)' }}>
                {event.confirmedCount}
              </span>
            </h3>
            <div className="mt-3 space-y-2.5">
              {(event.attendees || []).slice(0, 10).map((a) => (
                <Link
                  key={a.userId}
                  href={`/profiles/${a.username || ''}`}
                  className="flex items-center justify-between text-sm hover:underline"
                >
                  <span className="font-medium">{a.displayName}</span>
                  <span className="flex items-center gap-1.5 text-xs">
                    {a.checkedInAt && (
                      <span className="font-semibold" style={{ color: 'var(--ep-primary)' }}>
                        Checked in
                      </span>
                    )}
                    {a.isHost && (
                      <span
                        className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                        style={{ backgroundColor: 'var(--ep-surface-2)', color: 'var(--ep-text-muted)' }}
                      >
                        HOST
                      </span>
                    )}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
