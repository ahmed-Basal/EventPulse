# EventPulse — Multi-Tenant Event & Ticketing SaaS

Global English-only Event Management & Ticketing SaaS platform built with **Next.js 15 (App Router)**, **NestJS 11**, **Prisma ORM**, **PostgreSQL 17**, **Stripe Checkout & Subscriptions**, **Socket.IO**, **Server-Sent Events (SSE)**, and a **Multi-Provider Transactional Email Engine (Brevo / Resend / SMTP / Sandbox)**.

- **Live Web App (Vercel):** https://eventpulse-web-sandy.vercel.app
- **Live NestJS 11 API (Vercel + Supabase PostgreSQL 17):** https://eventpulse-api-umber.vercel.app/api/v1/health · [Swagger Docs](https://eventpulse-api-umber.vercel.app/api/docs)

## Product Showcase

### Editorial Discovery (Light & Dark Themes)
| Warm Alabaster Light | Deep Obsidian Dark |
|---|---|
| ![EventPulse Home Light](docs/screenshots/01-home-light.png) | ![EventPulse Home Dark](docs/screenshots/02-home-dark.png) |

### Core SaaS Workflows
| Explore Events & Filters | 8-Role RBAC Demo Access |
|---|---|
| ![Explore Events](docs/screenshots/03-explore-events.png) | ![8-Role RBAC Login](docs/screenshots/04-rbac-login.png) |

| QR Boarding Pass Ticket Wallet | Multi-Tenant SaaS Workspaces |
|---|---|
| ![Ticket Wallet QR](docs/screenshots/05-ticket-wallet-qr.png) | ![SaaS Workspaces](docs/screenshots/06-saas-workspaces.png) |

| Venue Door Check-In Console | Admin Command Center & Live Email Inspector |
|---|---|
| ![Venue Check-In Console](docs/screenshots/07-checkin-console.png) | ![Admin Email Inspector](docs/screenshots/09-email-inspector.png) |

## Architecture Highlights

- **Multi-Tenant SaaS Workspaces (`Organizations`):** Every event belongs to an isolated tenant workspace with team roles (`OWNER`, `ADMIN`, `MEMBER`) and plan-enforced quotas:
  - **Starter (`FREE`):** `$0/mo` · 3 events/month · 100 attendees/event · 5.0% ticket fee
  - **Pro (`PRO`):** `$29/mo` · 25 events/month · 500 attendees/event · 2.5% ticket fee
  - **Enterprise (`ENTERPRISE`):** `$99/mo` · 250 events/month · 5,000 attendees/event · 1.0% ticket fee
- **Role-Based Access Control (RBAC):** `USER` (Member), `MODERATOR`, `ORGANIZER`, and `ADMIN` roles enforced globally via NestJS `JwtAuthGuard` + `RolesGuard`, backed by JWT + HttpOnly refresh cookies.
- **Concurrency-Safe Ticketing & FIFO Waitlists:** PostgreSQL transaction-scoped advisory locks (`pg_advisory_xact_lock`) serialize RSVPs, automatic FIFO waitlist promotions, seat-hold checks, capacity edits, and Stripe webhook fulfillments so events never oversell.
- **Dual Stripe Billing + Sandbox Mode:**
  - Paid Event Ticket Checkout (`mode: 'payment'`) with idempotency keys, 30-minute seat holds, raw-body webhook signature verification, `ProcessedWebhookEvent` deduplication, QR check-in codes (`EP-XXXX-XXXX`), door check-in verification, and 1-click refunds.
  - SaaS Workspace Subscription Checkout (`mode: 'subscription'`) for `PRO` & `ENTERPRISE` tiers.
  - Automatic Sandbox Checkout simulator when `STRIPE_SECRET_KEY` is omitted so local dev & E2E tests verify the complete fulfillment pipeline out of the box.
- **Transactional Email Service & Live Inspector:**
  - Pluggable provider chain: **Resend API** → **Brevo API** → **SMTP (Nodemailer / Mailpit)** → **Local Sandbox**.
  - 8 XSS-escaped, responsive branded HTML templates (Welcome Verification, Password Reset, Ticket Confirmation with embedded QR image, Waitlist Promotion, Refund Confirmation, Event Cancellation, 24-Hour Event Reminder cron job, Workspace Plan Upgrade).
  - Every dispatched email is persisted in `EmailLog` and inspectable as rendered HTML inside **Admin Command Center → Email Inspector** (`/admin`).
- **Real-Time Collaboration:** Live Socket.IO Q&A threads with host/moderator pinning + Server-Sent Events (SSE) real-time notification bell.

## Quick Start (Local Development — Zero Docker Required)

1. **Install dependencies:**
   ```bash
   npm run install:all
   ```
2. **Start zero-config local PostgreSQL 17 (embedded PGlite wire server on port `5433`):**
   ```bash
   npm run db:local
   ```
3. **Sync schema & seed demo accounts/events:**
   ```bash
   npm run db:push
   npm run db:seed
   ```
4. **Start NestJS API (`http://localhost:4000/api/v1` · Swagger at `/api/docs`) & Next.js UI (`http://localhost:3000`):**
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

Or launch the entire stack (PostgreSQL 17, Redis 7, Mailpit webmail on `:8025`, Backend, Frontend) with Docker Compose:
```bash
docker compose up --build
```

## Demo Accounts — 8 Platform RBAC Roles (Password: `Password123!`)

| Role | Email | Capabilities |
|---|---|---|
| Platform Admin (`ADMIN`) | `admin@eventpulse.app` | Full Command Center, 8-role RBAC Matrix, Moderation, Refunds, Email Inspector, Audit Trail |
| Workspace Organizer (`ORGANIZER`) | `organizer@eventpulse.app` | Multi-tenant Workspaces, Plan Upgrades, Split-Screen Event Builder, Team Invites, Door Check-In |
| Finance Manager (`FINANCE_MANAGER`) | `finance@eventpulse.app` | SaaS MRR & Ticket GMV Ledger, Stripe Refunds, CSV Settlement Exports, Audit Trail |
| Support Agent (`SUPPORT_AGENT`) | `support@eventpulse.app` | Live Transactional Email Inspector, Test Email Dispatch, Attendee Order Lookup, Audit Trail |
| Check-In Staff (`CHECKIN_STAFF`) | `checkin@eventpulse.app` | Dedicated Venue Door Check-In Console (`/checkin`) for QR pass scanning & live headcount |
| Featured Speaker (`SPEAKER`) | `speaker@eventpulse.app` | Verified `SPEAKER` badge on Q&A threads + ability to pin official session answers |
| Community Moderator (`MODERATOR`) | `moderator@eventpulse.app` | Pin & remove Live Q&A comments across sessions, Waitlist & RSVP participation |
| Member / Attendee (`USER`) | `member@eventpulse.app` | Discovery, Bookmarks, Free RSVP, FIFO Waitlist, Stripe Tickets, QR Boarding Pass Wallet |

**Multi-Tenant Workspace Roles (`OrgRole`):** `OWNER`, `ADMIN`, `FINANCE`, `STAFF`, `MEMBER`.

## Verification & Testing

```bash
# NestJS Unit Tests (Email templates & XSS escaping)
npm run test:backend

# NestJS Supertest API E2E Tests (RBAC, SaaS Workspaces, Stripe/Sandbox, QR Check-In, Refunds, Emails)
npm run test:backend:e2e

# Playwright Full-Stack Browser E2E Tests (Desktop + Mobile 390px)
npm run test:e2e
```
