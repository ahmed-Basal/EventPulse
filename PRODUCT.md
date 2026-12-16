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

## Multi-Tenant SaaS & RBAC Roles (8 Platform Roles + 5 Workspace Roles)
1. **Guest:** Browse public discovery feed, search/filter/map view, view event details & public organizer profiles, register or sign in.
2. **Member (`USER`):** Free RSVP, FIFO Waitlist enrollment & automatic promotion, Paid Ticket checkout (Stripe / Sandbox), Boarding-Pass Ticket Wallet with QR Check-In codes (`EP-*`), Saved Bookmarks, Live Q&A Comments, Organizer Follow Graph, Real-Time SSE Notification Center.
3. **Featured Speaker (`SPEAKER`):** Verified `SPEAKER` badge on live Q&A threads + permission to pin official session answers.
4. **Moderator (`MODERATOR`):** Member capabilities plus live Q&A moderation (pin/remove any comment across sessions).
5. **Check-In Staff (`CHECKIN_STAFF`):** Dedicated Venue Door Check-In Console (`/checkin`) for event-day QR pass validation and live headcount tracking without financial or workspace admin privileges.
6. **Support Agent (`SUPPORT_AGENT`):** Live Transactional Email Inspector, Test Email verification sender, attendee Order Lookup, and Audit Trail visibility without RBAC or refund powers.
7. **Finance Manager (`FINANCE_MANAGER`):** SaaS MRR & Ticket GMV revenue dashboard, Stripe/Sandbox Refund issuance, CSV Settlement Exports, and Audit Trail access without RBAC or event deletion powers.
8. **Organizer (`ORGANIZER`):** Multi-tenant Workspace creation & management (`OWNER`, `ADMIN`, `FINANCE`, `STAFF`, `MEMBER`), Team invitations, SaaS Plan upgrades (`FREE` / `PRO` / `ENTERPRISE`) via Stripe Subscriptions, Split-screen Event Builder with live preview, Capacity/Pricing/Cover management, Attendee Check-In verification, Workspace Analytics.
9. **Platform Admin (`ADMIN`):** Executive Command Center KPIs, 8-Role RBAC Matrix, Event Moderation (Cancel/Restore/Delete), Refunds, CSV Exports, Email Inspector, and Searchable Audit Trail.
