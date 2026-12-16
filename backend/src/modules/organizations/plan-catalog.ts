import { SaasPlan } from '@prisma/client';

export interface PlanDefinition {
  plan: SaasPlan;
  name: string;
  monthlyPriceCents: number;
  maxEventsPerMonth: number;
  maxAttendeesPerEvent: number;
  platformFeeBps: number;
  features: string[];
}

export const PLAN_CATALOG: Record<SaasPlan, PlanDefinition> = {
  [SaasPlan.FREE]: {
    plan: SaasPlan.FREE,
    name: 'Starter',
    monthlyPriceCents: 0,
    maxEventsPerMonth: 3,
    maxAttendeesPerEvent: 100,
    platformFeeBps: 500,
    features: [
      'Up to 3 events per month',
      'Up to 100 attendees per event',
      '5.0% ticket processing platform fee',
      'QR check-in passes & FIFO waitlists',
      'Transactional email notifications',
    ],
  },
  [SaasPlan.PRO]: {
    plan: SaasPlan.PRO,
    name: 'Pro',
    monthlyPriceCents: 2900,
    maxEventsPerMonth: 25,
    maxAttendeesPerEvent: 500,
    platformFeeBps: 250,
    features: [
      'Up to 25 events per month',
      'Up to 500 attendees per event',
      'Reduced 2.5% platform fee',
      'Multi-member organizer team roles',
      'Priority live Q&A moderation & analytics',
    ],
  },
  [SaasPlan.ENTERPRISE]: {
    plan: SaasPlan.ENTERPRISE,
    name: 'Enterprise',
    monthlyPriceCents: 9900,
    maxEventsPerMonth: 250,
    maxAttendeesPerEvent: 5000,
    platformFeeBps: 100,
    features: [
      'Up to 250 events per month',
      'Up to 5,000 attendees per event',
      'Lowest 1.0% platform fee',
      'Dedicated audit logs & custom SLA',
      'Custom email sender domain & webhook priority',
    ],
  },
};
