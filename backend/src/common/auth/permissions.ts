import { Role } from '@prisma/client';

export type Permission =
  | 'events:create'
  | 'events:moderate'
  | 'tickets:checkin'
  | 'billing:view'
  | 'billing:refund'
  | 'billing:export'
  | 'emails:inspect'
  | 'emails:send_test'
  | 'qa:pin'
  | 'qa:delete_any'
  | 'audit:read'
  | 'rbac:manage';

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.USER]: [],
  [Role.SPEAKER]: ['qa:pin'],
  [Role.MODERATOR]: ['qa:pin', 'qa:delete_any'],
  [Role.CHECKIN_STAFF]: ['tickets:checkin'],
  [Role.SUPPORT_AGENT]: ['billing:view', 'emails:inspect', 'emails:send_test', 'audit:read'],
  [Role.FINANCE_MANAGER]: ['billing:view', 'billing:refund', 'billing:export', 'audit:read'],
  [Role.ORGANIZER]: ['events:create', 'tickets:checkin', 'billing:refund', 'qa:pin', 'qa:delete_any'],
  [Role.ADMIN]: [
    'events:create',
    'events:moderate',
    'tickets:checkin',
    'billing:view',
    'billing:refund',
    'billing:export',
    'emails:inspect',
    'emails:send_test',
    'qa:pin',
    'qa:delete_any',
    'audit:read',
    'rbac:manage',
  ],
};

export function resolvePermissions(roles: Role[]): Permission[] {
  const set = new Set<Permission>();
  for (const role of roles) {
    for (const perm of ROLE_PERMISSIONS[role] || []) {
      set.add(perm);
    }
  }
  return Array.from(set);
}
