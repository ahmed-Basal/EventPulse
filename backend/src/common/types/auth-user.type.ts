import { Role } from '@prisma/client';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  roles: Role[];
  emailVerified: boolean;
}
