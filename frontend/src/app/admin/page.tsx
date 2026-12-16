'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  DollarSign,
  Download,
  Eye,
  Mail,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { API_BASE, apiFetch, formatEventDate, formatMoneyAlways, getClientToken } from '@/lib/api';
import { useAuth, useToast } from '@/lib/providers';
import { AuditLogItem, EmailLogItem, Role } from '@/lib/types';

interface AdminDashboardData {
  kpis: {
    totalUsers: number;
    totalEvents: number;
    activeEvents: number;
    totalOrganizations: number;
    paidTicketsCount: number;
    grossTicketVolumeCents: number;
    platformFeeRevenueCents: number;
    saasMrrCents: number;
    emailsSentCount: number;
    emailProvider: string;
  };
  users: Array<{
    id: string;
    email: string;
    username: string;
    displayName: string;
    roles: Role[];
    emailVerified: boolean;
    _count: { hostedEvents: number; ticketOrders: number };
  }>;
  events: Array<{
    id: string;
    slug: string;
    title: string;
    city: string;
    date: string;
    priceCents: number;
    currency: string;
    maxCapacity: number;
    isCancelled: boolean;
    organization: { name: string; plan: string };
    host: { displayName: string };
    _count: { attendees: number; waitlist: number };
  }>;
  orders: Array<{
    id: string;
    totalAmountCents: number;
    platformFeeCents: number;
    currency: string;
    status: string;
    provider: string;
    checkInCode?: string | null;
    createdAt: string;
    event: { title: string; slug: string };
    user: { displayName: string; email: string };
    organization: { name: string };
  }>;
}

const ALL_ROLES: Role[] = [
  'USER',
  'SPEAKER',
  'MODERATOR',
  'CHECKIN_STAFF',
  'SUPPORT_AGENT',
  'FINANCE_MANAGER',
  'ORGANIZER',
  'ADMIN',
];

export default function AdminPage() {
  const queryClient = useQueryClient();
  const { user, loading } = useAuth();
  const { toast } = useToast();

  const [tab, setTab] = useState<'orders' | 'events' | 'users' | 'emails' | 'audit'>('orders');
  const [auditQuery, setAuditQuery] = useState('');
  const [emailQuery, setEmailQuery] = useState('');
  const [testEmailTo, setTestEmailTo] = useState('qa@eventpulse.app');
  const [selectedEmail, setSelectedEmail] = useState<EmailLogItem | null>(null);
  const [sendingTest, setSendingTest] = useState(false);

  const isAdmin = Boolean(user?.roles.includes('ADMIN'));
  const canViewBilling = Boolean(
    isAdmin || user?.roles.includes('FINANCE_MANAGER') || user?.roles.includes('SUPPORT_AGENT'),
  );
  const canRefund = Boolean(isAdmin || user?.roles.includes('FINANCE_MANAGER'));
  const canExportCsv = Boolean(isAdmin || user?.roles.includes('FINANCE_MANAGER'));
  const canInspectEmails = Boolean(isAdmin || user?.roles.includes('SUPPORT_AGENT'));
  const canReadAudit = Boolean(
    isAdmin || user?.roles.includes('FINANCE_MANAGER') || user?.roles.includes('SUPPORT_AGENT'),
  );

  const { data: dashboard, isLoading } = useQuery<AdminDashboardData>({
    queryKey: ['admin-dashboard', user?.id],
    enabled: canViewBilling,
    queryFn: () => apiFetch<AdminDashboardData>('/admin/dashboard'),
  });

  const { data: emails = [] } = useQuery<EmailLogItem[]>({
    queryKey: ['admin-emails', emailQuery],
    enabled: canInspectEmails && tab === 'emails',
    queryFn: () =>
      apiFetch<EmailLogItem[]>(`/admin/emails${emailQuery ? `?q=${encodeURIComponent(emailQuery)}` : ''}`),
  });

  const { data: auditLogs = [] } = useQuery<AuditLogItem[]>({
    queryKey: ['admin-audit', auditQuery],
    enabled: canReadAudit && tab === 'audit',
    queryFn: () =>
      apiFetch<AuditLogItem[]>(`/admin/audit-logs${auditQuery ? `?q=${encodeURIComponent(auditQuery)}` : ''}`),
  });

  if (loading) return <div className="mx-auto max-w-7xl px-4 py-12">Loading Operations Console...</div>;

  if (!user || !canViewBilling) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Shield className="mx-auto h-10 w-10" style={{ color: 'var(--ep-accent)' }} />
        <h1 className="mt-4 font-display text-2xl font-bold">Operations Access Required</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
          This console is restricted to Platform Admins, Finance Managers, and Support Agents.
        </p>
        <Link href="/auth/login" className="ep-btn-primary mt-6 inline-flex px-5 py-2.5 text-sm">
          Sign In with Operations Role
        </Link>
      </div>
    );
  }

  const handleExportCsv = async () => {
    try {
      const token = getClientToken();
      const res = await fetch(`${API_BASE}/admin/finance/export`, {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('CSV export not permitted for your role.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'eventpulse-settlements.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast('Settlements CSV exported.', 'success');
    } catch (err: any) {
      toast(err.message || 'Export failed.', 'error');
    }
  };

  const handleToggleRole = async (targetUserId: string, currentRoles: Role[], role: Role) => {
    const next = currentRoles.includes(role)
      ? currentRoles.filter((r) => r !== role)
      : [...currentRoles, role];
    try {
      await apiFetch(`/admin/users/${targetUserId}/roles`, {
        method: 'PATCH',
        body: JSON.stringify({ roles: next.length ? next : ['USER'] }),
      });
      toast('User RBAC roles updated.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast(err.message || 'Could not update roles.', 'error');
    }
  };

  const handleRefundOrder = async (orderId: string) => {
    try {
      await apiFetch(`/payments/orders/${orderId}/refund`, { method: 'POST' });
      toast('Order refunded and confirmation email sent.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast(err.message || 'Refund failed.', 'error');
    }
  };

  const handleCancelEvent = async (eventId: string) => {
    try {
      await apiFetch(`/events/${eventId}/cancel`, { method: 'POST' });
      toast('Event status toggled.', 'success');
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast(err.message || 'Action failed.', 'error');
    }
  };

  const handleDeleteEvent = async (eventId: string, title: string) => {
    if (!window.confirm(`Permanently delete "${title}"?`)) return;
    try {
      await apiFetch(`/events/${eventId}`, { method: 'DELETE' });
      toast('Event deleted.', 'info');
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast(err.message || 'Delete failed.', 'error');
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    try {
      const log = await apiFetch<EmailLogItem>('/admin/emails/test', {
        method: 'POST',
        body: JSON.stringify({ to: testEmailTo }),
      });
      toast(`Test email dispatched via ${log.provider} (${log.status}).`, 'success');
      setSelectedEmail(log);
      queryClient.invalidateQueries({ queryKey: ['admin-emails'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
    } catch (err: any) {
      toast(err.message || 'Failed to send test email.', 'error');
    } finally {
      setSendingTest(false);
    }
  };

  const kpis = dashboard?.kpis;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Admin Command Center
          </h1>
          <p className="mt-1.5 text-sm" style={{ color: 'var(--ep-text-secondary)' }}>
            Real-time SaaS MRR, Stripe ticket settlements, RBAC governance, live Email Inspector, and audit trails.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canExportCsv && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="ep-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
            >
              <Download className="h-3.5 w-3.5" />
              Export Settlements CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] })}
            className="ep-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Telemetry
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 tabular-nums">
        <div className="ep-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
            <span>SaaS MRR</span>
            <DollarSign className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold">
            {kpis ? formatMoneyAlways(kpis.saasMrrCents) : '—'}
          </div>
          <div className="mt-1 text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
            {kpis?.totalOrganizations ?? 0} multi-tenant workspaces
          </div>
        </div>

        <div className="ep-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
            <span>Ticket GMV</span>
            <Activity className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold">
            {kpis ? formatMoneyAlways(kpis.grossTicketVolumeCents) : '—'}
          </div>
          <div className="mt-1 text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
            {kpis?.paidTicketsCount ?? 0} paid orders · {kpis ? formatMoneyAlways(kpis.platformFeeRevenueCents) : '$0'} fees
          </div>
        </div>

        <div className="ep-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
            <span>Users &amp; Events</span>
            <Users className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold">
            {kpis?.totalUsers ?? '—'} / {kpis?.activeEvents ?? '—'}
          </div>
          <div className="mt-1 text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
            Registered accounts / active events
          </div>
        </div>

        <div className="ep-surface rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: 'var(--ep-text-muted)' }}>
            <span>Email Pipeline</span>
            <Mail className="h-4 w-4" style={{ color: 'var(--ep-primary)' }} />
          </div>
          <div className="mt-2 font-mono text-2xl font-extrabold">{kpis?.emailsSentCount ?? '—'}</div>
          <div className="mt-1 text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
            Active provider: <strong className="uppercase">{kpis?.emailProvider || 'local'}</strong>
          </div>
        </div>
      </div>

      {/* Navigation Tabs (Filtered by Granular Permissions) */}
      <div className="mt-8 flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--ep-border)' }}>
        {[
          { id: 'orders', label: canRefund ? 'Orders & Refunds' : 'Order Lookup', show: canViewBilling },
          { id: 'events', label: 'Events Moderation', show: isAdmin },
          { id: 'users', label: 'RBAC Roles', show: isAdmin },
          { id: 'emails', label: 'Email Inspector', show: canInspectEmails },
          { id: 'audit', label: 'Audit Trail', show: canReadAudit },
        ]
          .filter((item) => item.show)
          .map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as any)}
            className="rounded-lg px-4 py-2 text-sm font-bold transition-colors"
            style={{
              backgroundColor: tab === item.id ? 'var(--ep-primary)' : 'var(--ep-surface-2)',
              color: tab === item.id ? 'var(--ep-primary-ink)' : 'var(--ep-text-secondary)',
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {isLoading ? (
          <div className="ep-surface h-64 animate-pulse rounded-2xl" />
        ) : tab === 'orders' ? (
          <div className="ep-surface overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--ep-border)', color: 'var(--ep-text-muted)' }}>
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Attendee</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--ep-border)' }}>
                {dashboard?.orders.map((o) => (
                  <tr key={o.id}>
                    <td className="px-5 py-3.5 font-semibold">{o.event.title}</td>
                    <td className="px-5 py-3.5">
                      <div>{o.user.displayName}</div>
                      <div className="text-xs" style={{ color: 'var(--ep-text-muted)' }}>{o.user.email}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold tabular-nums">
                      {formatMoneyAlways(o.totalAmountCents, o.currency)}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">{o.checkInCode || '—'}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className="rounded px-2 py-0.5 font-mono text-xs font-bold"
                        style={{
                          backgroundColor:
                            o.status === 'PAID'
                              ? 'var(--ep-primary-soft)'
                              : o.status === 'REFUNDED'
                                ? 'var(--ep-accent-soft)'
                                : 'var(--ep-amber-soft)',
                          color:
                            o.status === 'PAID'
                              ? 'var(--ep-primary)'
                              : o.status === 'REFUNDED'
                                ? 'var(--ep-accent)'
                                : 'var(--ep-amber)',
                        }}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {o.status === 'PAID' && canRefund && (
                        <button
                          type="button"
                          onClick={() => handleRefundOrder(o.id)}
                          className="ep-btn-danger px-3 py-1.5 text-xs"
                        >
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'events' ? (
          <div className="ep-surface overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--ep-border)', color: 'var(--ep-text-muted)' }}>
                <tr>
                  <th className="px-5 py-3.5">Event</th>
                  <th className="px-5 py-3.5">Workspace</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Seats</th>
                  <th className="px-5 py-3.5">State</th>
                  <th className="px-5 py-3.5 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--ep-border)' }}>
                {dashboard?.events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="px-5 py-3.5 font-semibold">
                      <Link href={`/events/${ev.slug}`} className="hover:underline">
                        {ev.title}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-xs">{ev.organization.name}</td>
                    <td className="px-5 py-3.5 text-xs tabular-nums">{formatEventDate(ev.date)}</td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums">
                      {ev._count.attendees}/{ev.maxCapacity}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className="rounded px-2 py-0.5 font-mono text-xs font-bold"
                        style={{
                          backgroundColor: ev.isCancelled ? 'var(--ep-accent-soft)' : 'var(--ep-primary-soft)',
                          color: ev.isCancelled ? 'var(--ep-accent)' : 'var(--ep-primary)',
                        }}
                      >
                        {ev.isCancelled ? 'CANCELLED' : 'ACTIVE'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleCancelEvent(ev.id)}
                          className="ep-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          {ev.isCancelled ? 'Restore' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev.id, ev.title)}
                          className="ep-btn-danger inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'users' ? (
          <div className="ep-surface overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--ep-border)', color: 'var(--ep-text-muted)' }}>
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">RBAC Role Matrix</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--ep-border)' }}>
                {dashboard?.users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5 font-semibold">
                      <Link href={`/profiles/${u.username}`} className="hover:underline">
                        {u.displayName}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs">{u.email}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_ROLES.map((role) => {
                          const active = u.roles.includes(role);
                          return (
                            <button
                              key={role}
                              type="button"
                              onClick={() => handleToggleRole(u.id, u.roles, role)}
                              className="rounded-md border px-2.5 py-1 font-mono text-xs font-bold transition-colors"
                              style={{
                                backgroundColor: active ? 'var(--ep-primary)' : 'var(--ep-surface-2)',
                                borderColor: active ? 'var(--ep-primary)' : 'var(--ep-border)',
                                color: active ? 'var(--ep-primary-ink)' : 'var(--ep-text-muted)',
                              }}
                            >
                              {role}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'emails' ? (
          <div className="space-y-5">
            {/* Test Email Trigger + Search */}
            <div className="grid gap-4 lg:grid-cols-2">
              <form onSubmit={handleSendTestEmail} className="ep-surface flex gap-2 rounded-2xl p-4">
                <input
                  type="email"
                  required
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder="Recipient for test email..."
                  className="ep-input flex-1 px-3.5 py-2 text-sm"
                />
                <button type="submit" disabled={sendingTest} className="ep-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm">
                  <Send className="h-4 w-4" />
                  {sendingTest ? 'Sending...' : 'Send Test Email'}
                </button>
              </form>
              <div className="ep-surface flex items-center rounded-2xl p-4">
                <input
                  type="search"
                  value={emailQuery}
                  onChange={(e) => setEmailQuery(e.target.value)}
                  placeholder="Filter emails by recipient, subject, or template..."
                  className="ep-input w-full px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="ep-surface max-h-[540px] divide-y overflow-y-auto rounded-2xl" style={{ borderColor: 'var(--ep-border)' }}>
                {emails.length === 0 ? (
                  <div className="p-8 text-center text-sm" style={{ color: 'var(--ep-text-muted)' }}>
                    No emails logged yet.
                  </div>
                ) : (
                  emails.map((em) => (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => setSelectedEmail(em)}
                      className="flex w-full items-start justify-between gap-3 p-4 text-left transition-colors"
                      style={{
                        backgroundColor: selectedEmail?.id === em.id ? 'var(--ep-primary-soft)' : 'transparent',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold">{em.subject}</div>
                        <div className="mt-0.5 truncate font-mono text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
                          To: {em.to}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px]" style={{ color: 'var(--ep-text-muted)' }}>
                          <span className="font-mono uppercase">{em.template}</span>
                          <span>·</span>
                          <span>{new Date(em.createdAt).toLocaleString()}</span>
                        </div>
                      </div>
                      <span
                        className="shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor: em.status === 'FAILED' ? 'var(--ep-accent-soft)' : 'var(--ep-primary-soft)',
                          color: em.status === 'FAILED' ? 'var(--ep-accent)' : 'var(--ep-primary)',
                        }}
                      >
                        {em.status}
                      </span>
                    </button>
                  ))
                )}
              </div>

              {/* Rendered HTML Email Preview */}
              <div className="ep-surface overflow-hidden rounded-2xl">
                <div
                  className="flex items-center justify-between border-b px-5 py-3 text-xs font-bold uppercase tracking-wider"
                  style={{ borderColor: 'var(--ep-border)', color: 'var(--ep-text-muted)' }}
                >
                  <span className="flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" />
                    Rendered HTML Preview
                  </span>
                  {selectedEmail && <span className="font-mono">{selectedEmail.provider}</span>}
                </div>
                {selectedEmail ? (
                  <iframe
                    title="Email HTML Preview"
                    srcDoc={selectedEmail.html}
                    className="h-[490px] w-full border-0 bg-white"
                    sandbox="allow-same-origin"
                  />
                ) : (
                  <div className="flex h-[490px] items-center justify-center p-8 text-center text-sm" style={{ color: 'var(--ep-text-muted)' }}>
                    Select any transactional email on the left to inspect its exact rendered HTML output.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <input
              type="search"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Search audit logs by action, actor email, or entity..."
              className="ep-input w-full max-w-md px-3.5 py-2.5 text-sm"
            />
            <div className="ep-surface overflow-x-auto rounded-2xl">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase tracking-wider" style={{ borderColor: 'var(--ep-border)', color: 'var(--ep-text-muted)' }}>
                  <tr>
                    <th className="px-5 py-3">Timestamp</th>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">Actor</th>
                    <th className="px-5 py-3">Entity</th>
                    <th className="px-5 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--ep-border)' }}>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-5 py-3 font-mono text-xs tabular-nums" style={{ color: 'var(--ep-text-muted)' }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs font-bold" style={{ color: 'var(--ep-primary)' }}>
                        {log.action}
                      </td>
                      <td className="px-5 py-3 text-xs">{log.actorEmail || 'system'}</td>
                      <td className="px-5 py-3 text-xs">{log.entityType}</td>
                      <td className="px-5 py-3 font-mono text-xs" style={{ color: 'var(--ep-text-secondary)' }}>
                        {JSON.stringify(log.details || {})}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
