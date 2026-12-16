# EventPulse — Product Specification

## Platform
Web (Desktop & Mobile responsive SaaS application)

## Stack
- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, TanStack Query v5, Lucide Icons, Leaflet, Socket.IO Client, Zod
- **Backend:** NestJS 11, TypeScript, Prisma ORM, PostgreSQL 17, Socket.IO, SSE, Stripe SDK, Nodemailer/Resend/Brevo Multi-Provider Email Engine, Swagger OpenAPI 3.1
- **Testing:** Jest + Supertest (Backend Unit & API Integration), Playwright (Full-Stack E2E across all roles & workflows)

## Brand Identity
- **Name:** EventPulse
- **Language:** Global English (LTR) only.
- **Voice:** Crisp, operational, editorial engineering utility — scannable, high-signal, zero marketing fluff.
- **Visual System:** Elevated light & dark dual-theme surface craft — Warm Alabaster (`#f7f6f2`) & Deep Obsidian (`#0b0d12`) grounds, Emerald (`#0d7a5f` / `#10b981`) primary action color, Vermilion (`#dc422b` / `#f25c43`) accent/status color, `Archivo` display headings, `Manrope` body UI, `JetBrains Mono` for ticket codes, prices, timestamps, and metrics.

## Multi-Tenant SaaS & RBAC Roles
1. **Guest:** Browse public discovery feed, search/filter/map view, view event details & public organizer profiles, register or sign in.
2. **Member (`USER`):** Free RSVP, FIFO Waitlist enrollment & automatic promotion, Paid Ticket checkout (Stripe / Sandbox), Boarding-Pass Ticket Wallet with QR Check-In codes (`EP-*`), Saved Bookmarks, Live Q&A Comments, Organizer Follow Graph, Real-Time SSE Notification Center.
3. **Moderator (`MODERATOR`):** Member capabilities plus live Q&A moderation (pin/remove comments), attendee roster inspection.
4. **Organizer (`ORGANIZER`):** Multi-tenant Workspace creation & management, Team invitations, SaaS Plan upgrades (`FREE` / `PRO` / `ENTERPRISE`) via Stripe Subscriptions, Split-screen Event Builder with live preview, Capacity/Pricing/Cover management, Attendee Check-In verification by Ticket Code, Workspace Analytics.
5. **Platform Admin (`ADMIN`):** Executive Command Center KPIs (MRR, Ticket GMV, Conversion, Capacity), User RBAC Role Manager, Event Moderation (Cancel/Restore/Delete), Order Refund Trigger, Live Transactional Email Inspector & Test Email Sender, Searchable Audit Trail.
