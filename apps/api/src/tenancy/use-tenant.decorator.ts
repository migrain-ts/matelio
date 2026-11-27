import { applyDecorators, UseGuards, UseInterceptors } from '@nestjs/common';
import { SessionGuard } from '../auth/session.guard';
import { TenantGuard } from './tenant.guard';
import { TenantInterceptor } from './tenant.interceptor';
import { RoleGuard } from './role.guard';

export function UseTenant() {
  return applyDecorators(
    UseGuards(SessionGuard, TenantGuard, RoleGuard),
    UseInterceptors(TenantInterceptor),
  );
}
