export type Role =
  | 'USER'
  | 'SPEAKER'
  | 'MODERATOR'
  | 'CHECKIN_STAFF'
  | 'SUPPORT_AGENT'
  | 'FINANCE_MANAGER'
  | 'ORGANIZER'
  | 'ADMIN';

export type DemoRoleKey =
  | 'admin'
  | 'organizer'
  | 'finance'
  | 'support'
  | 'checkin'
  | 'speaker'
  | 'moderator'
  | 'member';

export type OrgRole = 'OWNER' | 'ADMIN' | 'FINANCE' | 'STAFF' | 'MEMBER';
export type SaasPlan = 'FREE' | 'PRO' | 'ENTERPRISE';

export interface UserOrganization {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  website?: string | null;
  plan: SaasPlan;
  planStatus: string;
  maxEventsPerMonth: number;
  maxAttendeesPerEvent: number;
  platformFeeBps: number;
  orgRole?: OrgRole;
  myRole?: OrgRole;
  eventsThisMonth?: number;
  grossRevenueCents?: number;
  platformFeesCents?: number;
  members?: Array<{
    id: string;
    role: OrgRole;
    user: {
      id: string;
      displayName: string;
      username: string;
      email: string;
      avatarUrl?: string | null;
    };
  }>;
  _count?: { events: number; ticketOrders: number };
}

export interface AuthUserProfile {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  location?: string | null;
  website?: string | null;
  roles: Role[];
  permissions?: string[];
  emailVerified: boolean;
  unreadNotifications: number;
  paidTicketsCount: number;
  bookmarksCount: number;
  organizations: UserOrganization[];
}

export interface EventSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  level: string;
  tags: string[];
  date: string;
  endDate?: string | null;
  city: string;
  venue: string;
  isOnline: boolean;
  meetingUrl?: string | null;
  latitude: number;
  longitude: number;
  coverImage?: string | null;
  priceCents: number;
  currency: string;
  maxCapacity: number;
  isCancelled: boolean;
  isPublished: boolean;
  organization: {
    id: string;
    name: string;
    slug: string;
    plan: SaasPlan;
    description?: string | null;
    website?: string | null;
  };
  host: {
    id: string;
    displayName: string;
    username: string;
    bio?: string | null;
    avatarUrl?: string | null;
    location?: string | null;
  };
  confirmedCount: number;
  waitlistCount: number;
  spotsRemaining: number;
  isSoldOut: boolean;
  isGoing: boolean;
  isHost: boolean;
  isSaved: boolean;
  waitlistPosition: number | null;
  commentsCount: number;
  attendees?: Array<{
    userId: string;
    isHost: boolean;
    checkedInAt?: string | null;
    displayName?: string;
    username?: string;
    avatarUrl?: string | null;
  }>;
  userTicket?: {
    id: string;
    checkInCode: string;
    checkedInAt?: string | null;
    status: string;
    totalAmountCents: number;
    currency: string;
  } | null;
}

export interface TicketOrder {
  id: string;
  eventId: string;
  quantity: number;
  unitPriceCents: number;
  platformFeeCents: number;
  totalAmountCents: number;
  currency: string;
  status: 'PENDING' | 'PAID' | 'REFUNDED' | 'EXPIRED' | 'FAILED';
  provider: 'STRIPE' | 'SANDBOX';
  checkInCode?: string | null;
  checkedInAt?: string | null;
  refundedAt?: string | null;
  expiresAt: string;
  createdAt: string;
  event: {
    id: string;
    slug: string;
    title: string;
    date: string;
    city: string;
    venue: string;
    isOnline?: boolean;
    coverImage?: string | null;
    category?: string;
    isCancelled?: boolean;
  };
  organization?: { id: string; name: string; slug: string };
}

export interface CommentItem {
  id: string;
  eventId: string;
  body: string;
  isPinned: boolean;
  createdAt: string;
  author: {
    id: string;
    displayName: string;
    username: string;
    avatarUrl?: string | null;
    roles: Role[];
  };
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PlanDefinition {
  plan: SaasPlan;
  name: string;
  monthlyPriceCents: number;
  maxEventsPerMonth: number;
  maxAttendeesPerEvent: number;
  platformFeeBps: number;
  features: string[];
}

export interface EmailLogItem {
  id: string;
  to: string;
  subject: string;
  template: string;
  provider: string;
  status: 'SENT' | 'SANDBOX' | 'FAILED';
  messageId?: string | null;
  error?: string | null;
  html: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown> | null;
  createdAt: string;
}
