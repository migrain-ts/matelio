import { SetMetadata } from '@nestjs/common';
import type { Role } from '@matelio/database';

export const REQUIRED_ROLES_KEY = 'requiredRoles';

export function RequiresRole(...roles: Role[]) {
  return SetMetadata(REQUIRED_ROLES_KEY, roles);
}
