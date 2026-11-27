import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@matelio/database';
import { REQUIRED_ROLES_KEY } from './requires-role.decorator';
import type { TenantedRequest } from './tenant.guard';

@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(REQUIRED_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }
    const tenant = context.switchToHttp().getRequest<TenantedRequest>().tenant;
    if (!tenant || !required.includes(tenant.role)) {
      throw new ForbiddenException();
    }
    return true;
  }
}
