import { PrismaClient, Role, OrgRole, SaasPlan, OrderStatus, PaymentProvider, EmailStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export const SEED_PASSWORD = 'Password123!';

async function main() {
  console.log('[Seed] Seeding EventPulse Multi-Tenant SaaS database...');

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  // 1. Users covering all 8 platform RBAC roles
  const users = [
    {
      id: 'usr_admin',
      email: 'admin@eventpulse.app',
      username: 'alex_mercer',
      displayName: 'Alex Mercer',
      bio: 'Platform Architect & EventPulse Lead. Building resilient multi-tenant developer infrastructure.',
      location: 'San Francisco, CA',
      website: 'https://eventpulse.app',
      roles: [Role.ADMIN, Role.ORGANIZER, Role.FINANCE_MANAGER, Role.SUPPORT_AGENT, Role.CHECKIN_STAFF, Role.MODERATOR, Role.USER],
      emailVerified: true,
    },
    {
      id: 'usr_organizer',
      email: 'organizer@eventpulse.app',
      username: 'claire_bennett',
      displayName: 'Claire Bennett',
      bio: 'Staff Systems Engineer & Cloud Guild Organizer. Hosting hands-on workshops across North America and Europe.',
      location: 'London, UK',
      website: 'https://cloudguild.dev',
      roles: [Role.ORGANIZER, Role.CHECKIN_STAFF, Role.USER],
      emailVerified: true,
    },
    {
      id: 'usr_finance',
      email: 'finance@eventpulse.app',
      username: 'elena_vance',
      displayName: 'Elena Vance',
      bio: 'Revenue Operations & Stripe Billing Lead overseeing ticket settlements, refunds, and SaaS MRR.',
      location: 'New York, NY',
      website: 'https://eventpulse.app/finance',
      roles: [Role.FINANCE_MANAGER, Role.USER],
      emailVerified: true,
    },
    {
      id: 'usr_support',
      email: 'support@eventpulse.app',
      username: 'david_park',
      displayName: 'David Park',
      bio: 'Customer Support Operations Specialist managing attendee order assistance and transactional email delivery.',
      location: 'Toronto, Canada',
      website: 'https://eventpulse.app/support',
      roles: [Role.SUPPORT_AGENT, Role.USER],
      emailVerified: true,
    },
    {
      id: 'usr_checkin',
      email: 'checkin@eventpulse.app',
      username: 'nina_patel',
      displayName: 'Nina Patel',
      bio: 'Venue Operations & Door Check-In Coordinator handling rapid QR pass validation on event day.',
      location: 'San Francisco, CA',
      website: null,
      roles: [Role.CHECKIN_STAFF, Role.USER],
      emailVerified: true,
    },
    {
      id: 'usr_speaker',
      email: 'speaker@eventpulse.app',
      username: 'liam_oconnor',
      displayName: 'Liam O\'Connor',
      bio: 'Principal Distributed Systems Speaker & Author. Keynote presenter on event-driven SaaS architectures.',
      location: 'Dublin, Ireland',
      website: 'https://liamoconnor.dev',
      roles: [Role.SPEAKER, Role.USER],
      emailVerified: true,
    },
    {
      id: 'usr_moderator',
      email: 'moderator@eventpulse.app',
      username: 'marcus_chen',
      displayName: 'Marcus Chen',
      bio: 'Frontend Architect & Community Moderator. Focused on accessible UI engineering and live technical Q&A.',
      location: 'Berlin, Germany',
      website: 'https://marcuschen.dev',
      roles: [Role.MODERATOR, Role.USER],
      emailVerified: true,
    },
    {
      id: 'usr_member',
      email: 'member@eventpulse.app',
      username: 'jordan_taylor',
      displayName: 'Jordan Taylor',
      bio: 'Full-Stack TypeScript Engineer exploring distributed systems, Next.js, and applied AI.',
      location: 'New York, NY',
      website: 'https://jordantaylor.io',
      roles: [Role.USER],
      emailVerified: true,
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {
        displayName: u.displayName,
        bio: u.bio,
        location: u.location,
        roles: u.roles,
        emailVerified: true,
      },
      create: {
        ...u,
        passwordHash,
      },
    });
  }

  // 2. Multi-Tenant SaaS Organizations (Workspaces)
  const cloudGuildOrg = await prisma.organization.upsert({
    where: { slug: 'cloud-guild' },
    update: {},
    create: {
      id: 'org_cloud_guild',
      name: 'Cloud Guild Collective',
      slug: 'cloud-guild',
      description: 'Global engineering community running distributed systems summits, workshops, and live architecture clinics.',
      website: 'https://cloudguild.dev',
      plan: SaasPlan.PRO,
      maxEventsPerMonth: 25,
      maxAttendeesPerEvent: 500,
      platformFeeBps: 250,
    },
  });

  const frontierLabsOrg = await prisma.organization.upsert({
    where: { slug: 'frontier-labs' },
    update: {},
    create: {
      id: 'org_frontier_labs',
      name: 'Frontier AI Labs',
      slug: 'frontier-labs',
      description: 'Applied AI research and production inference bootcamps hosted by senior ML engineers.',
      website: 'https://frontierlabs.ai',
      plan: SaasPlan.FREE,
      maxEventsPerMonth: 3,
      maxAttendeesPerEvent: 100,
      platformFeeBps: 500,
    },
  });

  // Organization Memberships across all 5 OrgRoles
  const memberships = [
    { organizationId: cloudGuildOrg.id, userId: 'usr_organizer', role: OrgRole.OWNER },
    { organizationId: cloudGuildOrg.id, userId: 'usr_admin', role: OrgRole.ADMIN },
    { organizationId: cloudGuildOrg.id, userId: 'usr_finance', role: OrgRole.FINANCE },
    { organizationId: cloudGuildOrg.id, userId: 'usr_checkin', role: OrgRole.STAFF },
    { organizationId: cloudGuildOrg.id, userId: 'usr_moderator', role: OrgRole.MEMBER },
    { organizationId: frontierLabsOrg.id, userId: 'usr_admin', role: OrgRole.OWNER },
    { organizationId: frontierLabsOrg.id, userId: 'usr_organizer', role: OrgRole.ADMIN },
    { organizationId: frontierLabsOrg.id, userId: 'usr_checkin', role: OrgRole.STAFF },
  ];

  for (const m of memberships) {
    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: m.organizationId, userId: m.userId } },
      update: { role: m.role },
      create: m,
    });
  }

  // 3. Follow Graph
  const follows = [
    { followerId: 'usr_member', followingId: 'usr_organizer' },
    { followerId: 'usr_member', followingId: 'usr_admin' },
    { followerId: 'usr_moderator', followingId: 'usr_organizer' },
  ];
  for (const f of follows) {
    await prisma.userFollow.upsert({
      where: { followerId_followingId: f },
      update: {},
      create: f,
    });
  }

  // 4. Rich Global Events (Free, Paid, Full-Waitlist, Remote, In-Person)
  const now = Date.now();
  const day = 86_400_000;

  const eventsData = [
    {
      id: 'evt_distributed_sf',
      slug: 'distributed-systems-architecture-summit',
      organizationId: cloudGuildOrg.id,
      hostId: 'usr_organizer',
      title: 'Distributed Systems & Event-Driven Architecture Summit',
      description:
        'A full-day engineering conference covering transactional outbox patterns, Postgres advisory locks, multi-tenant isolation, and zero-downtime schema migrations in production.',
      category: 'backend',
      level: 'Advanced',
      tags: ['nestjs', 'postgres', 'distributed-systems', 'saas'],
      date: new Date(now + 4 * day),
      endDate: new Date(now + 4 * day + 6 * 3600_000),
      city: 'San Francisco',
      venue: 'Pier 27 Innovation Hall',
      isOnline: false,
      latitude: 37.8065,
      longitude: -122.4018,
      coverImage: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80',
      priceCents: 7900,
      currency: 'usd',
      maxCapacity: 80,
    },
    {
      id: 'evt_nextjs_london',
      slug: 'nextjs-15-react-19-craft-workshop',
      organizationId: cloudGuildOrg.id,
      hostId: 'usr_organizer',
      title: 'Next.js 15 & Design Systems Craft Workshop',
      description:
        'Hands-on evening session dissecting React Server Components, streaming SSR, Tailwind v4 tokens, accessible keyboard navigation, and end-to-end Playwright testing.',
      category: 'frontend',
      level: 'Intermediate',
      tags: ['nextjs', 'react', 'design-systems', 'playwright'],
      date: new Date(now + 7 * day),
      endDate: new Date(now + 7 * day + 3 * 3600_000),
      city: 'London',
      venue: 'Shoreditch Foundry Studio',
      isOnline: false,
      latitude: 51.5246,
      longitude: -0.0781,
      coverImage: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1400&q=80',
      priceCents: 0,
      currency: 'usd',
      maxCapacity: 2, // Intentionally at capacity so FIFO Waitlist can be tested immediately!
    },
    {
      id: 'evt_ai_bootcamp_ny',
      slug: 'applied-ai-engineering-evals-bootcamp',
      organizationId: frontierLabsOrg.id,
      hostId: 'usr_admin',
      title: 'Applied AI Engineering & Evaluation Harnesses Bootcamp',
      description:
        'Build production agent workflows, retrieval pipelines, structured tool calling, latency budgets, and automated eval suites with real datasets.',
      category: 'ai',
      level: 'Advanced',
      tags: ['ai', 'llm', 'evals', 'typescript'],
      date: new Date(now + 11 * day),
      endDate: new Date(now + 11 * day + 7 * 3600_000),
      city: 'New York',
      venue: 'Hudson Yards Tech Commons',
      isOnline: false,
      latitude: 40.7536,
      longitude: -74.0021,
      coverImage: 'https://images.unsplash.com/photo-1591115765373-5207764f72e7?auto=format&fit=crop&w=1400&q=80',
      priceCents: 12900,
      currency: 'usd',
      maxCapacity: 45,
    },
    {
      id: 'evt_stripe_saas_berlin',
      slug: 'saas-billing-stripe-webhooks-deep-dive',
      organizationId: cloudGuildOrg.id,
      hostId: 'usr_organizer',
      title: 'SaaS Billing, Stripe Webhooks & Idempotency Deep Dive',
      description:
        'Learn how to build bullet-proof subscription billing, idempotent checkout flows, seat-hold concurrency locks, and webhook replay protection without double charges.',
      category: 'devops',
      level: 'Intermediate',
      tags: ['stripe', 'saas', 'billing', 'security'],
      date: new Date(now + 16 * day),
      endDate: new Date(now + 16 * day + 4 * 3600_000),
      city: 'Berlin',
      venue: 'Factory Berlin Mitte',
      isOnline: false,
      latitude: 52.5364,
      longitude: 13.3941,
      coverImage: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1400&q=80',
      priceCents: 4900,
      currency: 'usd',
      maxCapacity: 60,
    },
    {
      id: 'evt_security_remote',
      slug: 'zero-trust-multi-tenant-api-security',
      organizationId: frontierLabsOrg.id,
      hostId: 'usr_admin',
      title: 'Zero-Trust Multi-Tenant API Security Clinic',
      description:
        'Live remote clinic walking through RBAC enforcement, HttpOnly token rotation, rate limiting, audit trails, and OWASP API Top 10 defense patterns.',
      category: 'security',
      level: 'All Levels',
      tags: ['security', 'rbac', 'jwt', 'remote'],
      date: new Date(now + 20 * day),
      endDate: new Date(now + 20 * day + 2 * 3600_000),
      city: 'Remote',
      venue: 'EventPulse Live Stage',
      isOnline: true,
      meetingUrl: 'https://meet.eventpulse.app/security-clinic',
      latitude: 43.6532,
      longitude: -79.3832,
      coverImage: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1400&q=80',
      priceCents: 0,
      currency: 'usd',
      maxCapacity: 200,
    },
    {
      id: 'evt_design_toronto',
      slug: 'editorial-product-design-engineering-forum',
      organizationId: cloudGuildOrg.id,
      hostId: 'usr_organizer',
      title: 'Editorial Product Design & Engineering Forum',
      description:
        'Where design directors and frontend engineers share real case studies on typography hierarchy, accessible dual-theme palettes, and purposeful motion.',
      category: 'design',
      level: 'All Levels',
      tags: ['design', 'typography', 'css', 'ux'],
      date: new Date(now + 26 * day),
      endDate: new Date(now + 26 * day + 4 * 3600_000),
      city: 'Toronto',
      venue: 'MaRS Discovery District Auditorium',
      isOnline: false,
      latitude: 43.6596,
      longitude: -79.3889,
      coverImage: 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=1400&q=80',
      priceCents: 3500,
      currency: 'usd',
      maxCapacity: 90,
    },
  ];

  for (const e of eventsData) {
    await prisma.event.upsert({
      where: { id: e.id },
      update: {},
      create: e,
    });
  }

  // 5. Attendees & Waitlist (evt_nextjs_london has capacity 2: host + member, moderator on waitlist)
  const attendees = [
    { eventId: 'evt_distributed_sf', userId: 'usr_organizer', isHost: true },
    { eventId: 'evt_distributed_sf', userId: 'usr_member', isHost: false },
    { eventId: 'evt_nextjs_london', userId: 'usr_organizer', isHost: true },
    { eventId: 'evt_nextjs_london', userId: 'usr_member', isHost: false },
    { eventId: 'evt_ai_bootcamp_ny', userId: 'usr_admin', isHost: true },
    { eventId: 'evt_stripe_saas_berlin', userId: 'usr_organizer', isHost: true },
    { eventId: 'evt_security_remote', userId: 'usr_admin', isHost: true },
    { eventId: 'evt_security_remote', userId: 'usr_moderator', isHost: false },
    { eventId: 'evt_design_toronto', userId: 'usr_organizer', isHost: true },
  ];

  for (const a of attendees) {
    await prisma.eventAttendee.upsert({
      where: { eventId_userId: { eventId: a.eventId, userId: a.userId } },
      update: {},
      create: a,
    });
  }

  await prisma.waitlistEntry.upsert({
    where: { eventId_userId: { eventId: 'evt_nextjs_london', userId: 'usr_moderator' } },
    update: {},
    create: {
      eventId: 'evt_nextjs_london',
      userId: 'usr_moderator',
    },
  });

  // 6. Seed a confirmed Paid TicketOrder for Jordan so Ticket Wallet & Admin Refund work immediately
  await prisma.ticketOrder.upsert({
    where: { id: 'ord_seed_sf_1' },
    update: {},
    create: {
      id: 'ord_seed_sf_1',
      eventId: 'evt_distributed_sf',
      userId: 'usr_member',
      organizationId: cloudGuildOrg.id,
      quantity: 1,
      unitPriceCents: 7900,
      platformFeeCents: 198,
      totalAmountCents: 7900,
      currency: 'usd',
      status: OrderStatus.PAID,
      provider: PaymentProvider.SANDBOX,
      stripeSessionId: 'cs_seed_sf_1',
      stripePaymentIntentId: 'pi_seed_sf_1',
      idempotencyKey: 'seed-ord-sf-1',
      checkInCode: 'EP-SF26-8492',
      expiresAt: new Date(now + 30 * 60_000),
    },
  });

  // 7. Seed Comments (Live Q&A)
  const existingComments = await prisma.comment.count();
  if (existingComments === 0) {
    await prisma.comment.createMany({
      data: [
        {
          eventId: 'evt_distributed_sf',
          authorId: 'usr_organizer',
          body: 'Welcome everyone! Slides and sample NestJS + Prisma repositories will be shared 24 hours before the keynote.',
          isPinned: true,
        },
        {
          eventId: 'evt_distributed_sf',
          authorId: 'usr_member',
          body: 'Will the session cover PostgreSQL advisory locks vs optimistic concurrency for high-traffic ticket sales?',
        },
        {
          eventId: 'evt_nextjs_london',
          authorId: 'usr_moderator',
          body: 'I am #1 on the waitlist—hoping a seat opens up before Tuesday!',
        },
      ],
    });
  }

  // 8. Seed initial Welcome Notification & EmailLog
  const existingNotifs = await prisma.notification.count();
  if (existingNotifs === 0) {
    await prisma.notification.createMany({
      data: [
        {
          userId: 'usr_member',
          type: 'TICKET_CONFIRMED',
          title: 'Ticket Confirmed',
          message: 'Your pass EP-SF26-8492 for Distributed Systems & Event-Driven Architecture Summit is ready.',
          link: '/tickets',
        },
        {
          userId: 'usr_organizer',
          type: 'WORKSPACE_UPGRADED',
          title: 'Cloud Guild Collective is on Pro',
          message: 'Your workspace unlocks up to 25 monthly events, 500 attendees per event, and reduced 2.5% platform fees.',
          link: '/workspaces',
        },
      ],
    });
  }

  const existingEmails = await prisma.emailLog.count();
  if (existingEmails === 0) {
    await prisma.emailLog.create({
      data: {
        to: 'member@eventpulse.app',
        subject: 'Your EventPulse Ticket — Distributed Systems & Event-Driven Architecture Summit',
        template: 'ticket-confirmation',
        provider: 'local',
        status: EmailStatus.SANDBOX,
        messageId: 'seed-msg-001',
        html: `<div style="font-family:Manrope,system-ui,sans-serif;background:#f7f6f2;padding:32px;"><div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e4e2da;border-radius:14px;padding:32px;"><h1 style="margin:0 0 12px;color:#14171f;font-size:22px;">Your ticket is confirmed</h1><p style="color:#485060;line-height:1.6;">Hi Jordan Taylor, your seat for <strong>Distributed Systems &amp; Event-Driven Architecture Summit</strong> is reserved.</p><div style="margin:24px 0;padding:18px;background:#f1efe9;border-radius:10px;font-family:monospace;font-size:20px;font-weight:700;color:#0d7a5f;text-align:center;">EP-SF26-8492</div><p style="color:#677082;font-size:13px;">Present this code or QR pass at Pier 27 Innovation Hall, San Francisco.</p></div></div>`,
        metadata: { orderId: 'ord_seed_sf_1', checkInCode: 'EP-SF26-8492' },
      },
    });
  }

  const existingAudits = await prisma.auditLog.count();
  if (existingAudits === 0) {
    await prisma.auditLog.create({
      data: {
        actorId: 'usr_admin',
        actorEmail: 'admin@eventpulse.app',
        organizationId: cloudGuildOrg.id,
        action: 'SYSTEM_SEEDED',
        entityType: 'Platform',
        entityId: 'eventpulse',
        details: { organizations: 2, users: 4, events: 6 },
      },
    });
  }

  console.log('[Seed] EventPulse database seeded successfully!');
}

main()
  .catch((e) => {
    console.error('[Seed] Failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
