'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, Plus, Sparkles, UserPlus, Users } from 'lucide-react';
import { apiFetch, formatMoneyAlways } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { OrgRole, PlanDefinition, SaasPlan, UserOrganization } from '@/lib/types';

export default function WorkspacesPage() {
  const queryClient = useQueryClient();
  const { user, loading, refreshUser } = useAuth();
  const { toast } = useToast();

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const [inviteOrgId, setInviteOrgId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('ADMIN');
  const [upgradingKey, setUpgradingKey] = useState<string | null>(null);

  const { data: orgs = [], isLoading } = useQuery<UserOrganization[]>({
    queryKey: ['my-organizations', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiFetch<UserOrganization[]>('/organizations/mine'),
  });

  const { data: plans = [] } = useQuery<PlanDefinition[]>({
    queryKey: ['org-plans'],
    queryFn: () => apiFetch<PlanDefinition[]>('/organizations/plans'),
  });

  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-12">Loading workspaces...</div>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold">Sign in to manage SaaS Workspaces</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          Organize your team, track monthly event quotas, and upgrade workspace plans with Stripe.
        </p>
        <Link href="/auth/login" className="ep-btn-primary mt-6 inline-flex px-5 py-2.5 text-sm">
          Sign In
        </Link>
      </div>
    );
  }

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await apiFetch('/organizations', {
        method: 'POST',
        body: JSON.stringify({ name: newName, description: newDesc }),
      });
      setNewName('');
      setNewDesc('');
      toast('Workspace created! Organizer permissions unlocked.', 'success');
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ['my-organizations'] });
    } catch (err: any) {
      toast(err.message || 'Could not create workspace.', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleInvite = async (e: React.FormEvent, orgId: string) => {
    e.preventDefault();
    try {
      await apiFetch(`/organizations/${orgId}/members`, {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
      });
      setInviteEmail('');
      setInviteOrgId(null);
      toast('Team member added to workspace.', 'success');
      queryClient.invalidateQueries({ queryKey: ['my-organizations'] });
    } catch (err: any) {
      toast(err.message || 'Could not invite member.', 'error');
    }
  };

  const handlePlanChange = async (orgId: string, plan: SaasPlan) => {
    setUpgradingKey(`${orgId}-${plan}`);
    try {
      const res = await apiFetch<{ checkoutUrl: string | null; organization: UserOrganization }>(
        `/payments/workspaces/${orgId}/subscribe`,
        {
          method: 'POST',
          body: JSON.stringify({ plan }),
        },
      );
      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
        return;
      }
      toast(`Workspace switched to ${plan} plan! Confirmation email dispatched.`, 'success');
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ['my-organizations'] });
    } catch (err: any) {
      toast(err.message || 'Plan update failed.', 'error');
    } finally {
      setUpgradingKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Multi-Tenant Workspaces
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
            Isolated tenant workspaces with per-plan event quotas, team roles, and Stripe subscription billing.
          </p>
        </div>
        <Link href="/events/new" className="ep-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm">
          <Plus className="h-4 w-4" />
          Host Event
        </Link>
      </div>

      {/* Create Workspace Form */}
      <form onSubmit={handleCreateOrg} className="ep-surface mt-8 rounded-2xl p-6">
        <h2 className="font-display text-lg font-bold">Launch a New Workspace</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1.4fr_auto]">
          <input
            required
            minLength={2}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Workspace name (e.g. Acme Engineering)"
            className="ep-input px-3.5 py-2.5 text-sm"
          />
          <input
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Short description of your community or company..."
            className="ep-input px-3.5 py-2.5 text-sm"
          />
          <button type="submit" disabled={creating} className="ep-btn-primary px-5 py-2.5 text-sm">
            {creating ? 'Creating...' : 'Create Workspace'}
          </button>
        </div>
      </form>

      {/* Workspaces List */}
      <div className="mt-8 space-y-6">
        {isLoading ? (
          <div className="ep-surface h-52 animate-pulse rounded-2xl" />
        ) : orgs.length === 0 ? (
          <div className="ep-surface rounded-2xl p-10 text-center">
            <Building2 className="mx-auto h-8 w-8" style={{ color: 'var(--ep-text-muted)' }} />
            <p className="mt-3 font-display text-lg font-bold">No workspaces yet</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
              Create your first free workspace above to start publishing events and selling Stripe tickets.
            </p>
          </div>
        ) : (
          orgs.map((org) => {
            const canManage = org.myRole === 'OWNER' || org.myRole === 'ADMIN' || user.roles.includes('ADMIN');
            const usedEvents = org.eventsThisMonth ?? 0;
            const quotaPct = Math.min(100, Math.round((usedEvents / Math.max(1, org.maxEventsPerMonth)) * 100));

            return (
              <div key={org.id} className="ep-surface rounded-2xl p-6">
                <div className="flex flex-col justify-between gap-4 border-b pb-5 sm:flex-row sm:items-start" style={{ borderColor: 'var(--ep-border)' }}>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-2xl font-bold">{org.name}</h2>
                      <span
                        className="rounded-md px-2.5 py-0.5 font-mono text-xs font-bold uppercase"
                        style={{
                          backgroundColor: org.plan === 'FREE' ? 'var(--ep-surface-2)' : 'var(--ep-primary-soft)',
                          color: org.plan === 'FREE' ? 'var(--ep-text-secondary)' : 'var(--ep-primary)',
                        }}
                      >
                        {org.plan} Plan
                      </span>
                      <span
                        className="rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold"
                        style={{ backgroundColor: 'var(--ep-surface-2)', color: 'var(--ep-text-muted)' }}
                      >
                        {org.myRole}
                      </span>
                    </div>
                    {org.description && (
                      <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
                        {org.description}
                      </p>
                    )}
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() => setInviteOrgId(inviteOrgId === org.id ? null : org.id)}
                      className="ep-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Invite Member
                    </button>
                  )}
                </div>

                {/* Metrics Grid */}
                <div className="mt-5 grid gap-4 sm:grid-cols-4 tabular-nums">
                  <div className="rounded-xl p-4" style={{ backgroundColor: 'var(--ep-surface-2)' }}>
                    <div className="text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
                      Monthly Event Quota
                    </div>
                    <div className="mt-1 font-mono text-xl font-bold">
                      {usedEvents} / {org.maxEventsPerMonth}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--ep-surface-3)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${quotaPct}%`, backgroundColor: 'var(--ep-primary)' }}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl p-4" style={{ backgroundColor: 'var(--ep-surface-2)' }}>
                    <div className="text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
                      Max Attendees / Event
                    </div>
                    <div className="mt-1 font-mono text-xl font-bold">{org.maxAttendeesPerEvent}</div>
                  </div>
                  <div className="rounded-xl p-4" style={{ backgroundColor: 'var(--ep-surface-2)' }}>
                    <div className="text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
                      Platform Ticket Fee
                    </div>
                    <div className="mt-1 font-mono text-xl font-bold">{(org.platformFeeBps / 100).toFixed(1)}%</div>
                  </div>
                  <div className="rounded-xl p-4" style={{ backgroundColor: 'var(--ep-surface-2)' }}>
                    <div className="text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
                      Gross Ticket Volume
                    </div>
                    <div className="mt-1 font-mono text-xl font-bold">
                      {formatMoneyAlways(org.grossRevenueCents ?? 0)}
                    </div>
                  </div>
                </div>

                {/* Invite Member Inline Form */}
                {inviteOrgId === org.id && (
                  <form
                    onSubmit={(e) => handleInvite(e, org.id)}
                    className="mt-5 flex flex-wrap items-center gap-2.5 rounded-xl border p-4"
                    style={{ borderColor: 'var(--ep-primary-border)', backgroundColor: 'var(--ep-primary-soft)' }}
                  >
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="Existing user email (e.g. member@eventpulse.app)"
                      className="ep-input flex-1 px-3 py-2 text-sm"
                    />
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                      className="ep-input px-3 py-2 text-sm"
                    >
                      <option value="ADMIN">Admin</option>
                      <option value="FINANCE">Finance</option>
                      <option value="STAFF">Check-In Staff</option>
                      <option value="MEMBER">Member</option>
                    </select>
                    <button type="submit" className="ep-btn-primary px-4 py-2 text-sm">
                      Add to Team
                    </button>
                  </form>
                )}

                {/* Team Roster */}
                {org.members && org.members.length > 0 && (
                  <div className="mt-5">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                      <Users className="h-3.5 w-3.5" />
                      Team ({org.members.length})
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {org.members.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs"
                          style={{ borderColor: 'var(--ep-border)', backgroundColor: 'var(--ep-surface-2)' }}
                        >
                          <span className="font-semibold">{m.user.displayName}</span>
                          <span className="font-mono text-[10px] uppercase" style={{ color: 'var(--ep-primary)' }}>
                            {m.role}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SaaS Subscription Upgrade Row */}
                {canManage && plans.length > 0 && (
                  <div className="mt-6 border-t pt-5" style={{ borderColor: 'var(--ep-border)' }}>
                    <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ep-text-muted)' }}>
                      Subscription Tier (Stripe Billing)
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      {plans.map((p) => {
                        const isCurrent = org.plan === p.plan;
                        const busy = upgradingKey === `${org.id}-${p.plan}`;
                        return (
                          <div
                            key={p.plan}
                            className="flex items-center justify-between rounded-xl border px-4 py-3"
                            style={{
                              borderColor: isCurrent ? 'var(--ep-primary)' : 'var(--ep-border)',
                              backgroundColor: isCurrent ? 'var(--ep-primary-soft)' : 'var(--ep-surface-2)',
                            }}
                          >
                            <div>
                              <div className="flex items-center gap-1.5 font-display text-sm font-bold">
                                {p.name}
                                {p.plan === 'PRO' && <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--ep-primary)' }} />}
                              </div>
                              <div className="font-mono text-xs tabular-nums" style={{ color: 'var(--ep-text-secondary)' }}>
                                ${p.monthlyPriceCents / 100}/mo · {(p.platformFeeBps / 100).toFixed(1)}% fee
                              </div>
                            </div>
                            {isCurrent ? (
                              <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: 'var(--ep-primary)' }}>
                                <Check className="h-3.5 w-3.5" />
                                Active
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handlePlanChange(org.id, p.plan)}
                                className="ep-btn-primary px-3 py-1.5 text-xs"
                              >
                                {busy ? 'Updating...' : `Switch to ${p.name}`}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
