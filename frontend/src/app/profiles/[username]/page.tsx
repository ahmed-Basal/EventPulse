'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Globe, MapPin, UserCheck, UserPlus } from 'lucide-react';
import { apiFetch, formatEventDate, formatPrice, getInitials } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';

interface ProfileData {
  id: string;
  username: string;
  displayName: string;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  roles: string[];
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isMe: boolean;
  hostedEvents: any[];
  attendingEvents: any[];
}

export default function ProfilePage() {
  const params = useParams<{ username: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState<'hosted' | 'attending'>('hosted');
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');

  const { data: profile, isLoading, isError } = useQuery<ProfileData>({
    queryKey: ['profile', params.username, user?.id],
    queryFn: () => apiFetch<ProfileData>(`/profiles/${params.username}`),
  });

  if (isLoading) return <div className="mx-auto max-w-5xl px-4 py-12">Loading profile...</div>;
  if (isError || !profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Profile not found</h1>
        <Link href="/events" className="ep-btn-primary mt-5 inline-flex px-5 py-2.5 text-sm">
          Explore Events
        </Link>
      </div>
    );
  }

  const startEditing = () => {
    setDisplayName(profile.displayName);
    setBio(profile.bio || '');
    setLocation(profile.location || '');
    setWebsite(profile.website || '');
    setEditing(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/profiles/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio, location, website }),
      });
      setEditing(false);
      toast('Profile updated.', 'success');
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ['profile', params.username] });
    } catch (err: any) {
      toast(err.message || 'Could not update profile.', 'error');
    }
  };

  const handleFollow = async () => {
    if (!user) {
      router.push('/auth/login');
      return;
    }
    try {
      const res = await apiFetch<{ following: boolean }>(`/profiles/${profile.username}/follow`, {
        method: 'POST',
      });
      toast(res.following ? `Now following ${profile.displayName}` : `Unfollowed ${profile.displayName}`, 'info');
      queryClient.invalidateQueries({ queryKey: ['profile', params.username] });
    } catch (err: any) {
      toast(err.message || 'Could not update follow status.', 'error');
    }
  };

  const list = tab === 'hosted' ? profile.hostedEvents : profile.attendingEvents;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="ep-surface rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex items-start gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-mono text-xl font-extrabold"
              style={{ backgroundColor: 'var(--ep-primary)', color: 'var(--ep-primary-ink)' }}
            >
              {getInitials(profile.displayName)}
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{profile.displayName}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm" style={{ color: 'var(--ep-text-muted)' }}>
                <span className="font-mono">@{profile.username}</span>
                {profile.roles.map((r) => (
                  <span
                    key={r}
                    className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                    style={{ backgroundColor: 'var(--ep-primary-soft)', color: 'var(--ep-primary)' }}
                  >
                    {r}
                  </span>
                ))}
              </div>
              {profile.bio && (
                <p className="mt-3 max-w-xl text-sm leading-relaxed" style={{ color: 'var(--ep-text-secondary)' }}>
                  {profile.bio}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium" style={{ color: 'var(--ep-text-muted)' }}>
                {profile.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.location}
                  </span>
                )}
                {profile.website && (
                  <a href={profile.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline">
                    <Globe className="h-3.5 w-3.5" />
                    {profile.website}
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {profile.isMe ? (
              <button type="button" onClick={startEditing} className="ep-btn-secondary px-4 py-2 text-sm">
                Edit Profile
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFollow}
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm ${
                  profile.isFollowing ? 'ep-btn-secondary' : 'ep-btn-primary'
                }`}
              >
                {profile.isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                {profile.isFollowing ? 'Following' : 'Follow'}
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 flex gap-6 border-t pt-4 text-sm tabular-nums" style={{ borderColor: 'var(--ep-border)' }}>
          <div>
            <span className="font-mono font-bold">{profile.followersCount}</span>{' '}
            <span style={{ color: 'var(--ep-text-muted)' }}>Followers</span>
          </div>
          <div>
            <span className="font-mono font-bold">{profile.followingCount}</span>{' '}
            <span style={{ color: 'var(--ep-text-muted)' }}>Following</span>
          </div>
          <div>
            <span className="font-mono font-bold">{profile.hostedEvents.length}</span>{' '}
            <span style={{ color: 'var(--ep-text-muted)' }}>Hosted</span>
          </div>
        </div>

        {editing && (
          <form onSubmit={handleSaveProfile} className="mt-6 space-y-4 border-t pt-6" style={{ borderColor: 'var(--ep-border)' }}>
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Display Name"
                className="ep-input px-3.5 py-2.5 text-sm"
              />
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, Country"
                className="ep-input px-3.5 py-2.5 text-sm"
              />
            </div>
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="Website URL"
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short bio..."
              className="ep-input w-full px-3.5 py-2.5 text-sm"
            />
            <div className="flex gap-2">
              <button type="submit" className="ep-btn-primary px-4 py-2 text-sm">
                Save Profile
              </button>
              <button type="button" onClick={() => setEditing(false)} className="ep-btn-secondary px-4 py-2 text-sm">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex gap-2">
        <button
          type="button"
          onClick={() => setTab('hosted')}
          className="rounded-lg px-4 py-2 text-sm font-bold"
          style={{
            backgroundColor: tab === 'hosted' ? 'var(--ep-primary)' : 'var(--ep-surface-2)',
            color: tab === 'hosted' ? 'var(--ep-primary-ink)' : 'var(--ep-text-secondary)',
          }}
        >
          Hosted ({profile.hostedEvents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('attending')}
          className="rounded-lg px-4 py-2 text-sm font-bold"
          style={{
            backgroundColor: tab === 'attending' ? 'var(--ep-primary)' : 'var(--ep-surface-2)',
            color: tab === 'attending' ? 'var(--ep-primary-ink)' : 'var(--ep-text-secondary)',
          }}
        >
          Attending ({profile.attendingEvents.length})
        </button>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {list.length === 0 ? (
          <div className="ep-surface col-span-2 rounded-2xl p-10 text-center text-sm" style={{ color: 'var(--ep-text-muted)' }}>
            No events in this tab yet.
          </div>
        ) : (
          list.map((ev) => (
            <Link
              key={ev.id}
              href={`/events/${ev.slug}`}
              className="ep-surface-interactive flex items-center justify-between gap-4 rounded-xl p-4"
            >
              <div className="min-w-0">
                <div className="font-display font-bold truncate">{ev.title}</div>
                <div className="mt-1 flex items-center gap-3 text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatEventDate(ev.date)}
                  </span>
                  <span>{ev.city}</span>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold" style={{ color: 'var(--ep-primary)' }}>
                {formatPrice(ev.priceCents, ev.currency)}
              </span>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
