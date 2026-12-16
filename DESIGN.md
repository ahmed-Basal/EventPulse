# EventPulse — Design System (`DESIGN.md`)

## Visual Direction
EventPulse pairs editorial clarity with operational SaaS density across both **Warm Alabaster Light** (daylight default) and **Deep Obsidian Dark** themes.

## Color Tokens
| Role | Light (`[data-theme='light']`) | Dark (`[data-theme='dark']`) | Usage |
|---|---|---|---|
| Canvas (`--ep-bg`) | `#f7f6f2` | `#0b0d12` | Primary page background |
| Subtle Band (`--ep-bg-subtle`) | `#efede7` | `#0f1219` | Editorial hero & footer bands |
| Surface (`--ep-surface`) | `#ffffff` | `#13161f` | Cards, tables, drawers |
| Elevated Surface (`--ep-surface-2`) | `#f1efe9` | `#1b202c` | Inputs, secondary pills, QR pass stub |
| Primary Action (`--ep-primary`) | `#0d7a5f` | `#10b981` | Primary CTAs, active tabs, confirmed badges |
| Accent / Danger (`--ep-accent`) | `#dc422b` | `#f25c43` | Refunds, cancellations, unread counts, destructive actions |
| Warning / Waitlist (`--ep-amber`) | `#b45309` | `#f59e0b` | FIFO waitlist states, pending checkout holds |

## Typography
- **Display (`--font-display`):** `Archivo` (weights 500–800, balanced wrapping, tight tracking `-0.03em` on heroes).
- **UI & Body (`--font-sans`):** `Manrope` (weights 400–800, crisp legibility across dense tables and forms).
- **Data & Codes (`--font-mono`):** `JetBrains Mono` (`tabular-nums`) for prices, seat ratios, countdowns, check-in codes (`EP-XXXX-XXXX`), and audit log timestamps.

## Craft Principles
- **Zero eyebrow kickers above headings** — headlines carry hierarchy on their own.
- **Zero nested cards** — clean 1px border hierarchy (`--ep-border`) and soft offset shadows.
- **Full browser surface theming** — custom scrollbars, caret color, selection tint, and keyboard `:focus-visible` rings tied to `--ep-primary`.
- **Signature Surfaces:** Boarding-pass QR ticket wallet (`TicketPassCard`), Luma-inspired split-screen live-preview Event Builder (`/events/new`), interactive Leaflet venue map, and live HTML Email Inspector iframe inside the Admin Command Center.
