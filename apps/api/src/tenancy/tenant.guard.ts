import {
  type CanActivate,
  type ExecutionContext,
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma } from '@matelio/database';
import type { AuthedRequest } from '../auth/session.guard';
import type { TenantInfo } from './tenant.context';

export interface TenantedRequest extends AuthedRequest {
  tenant?: TenantInfo;
}

@Injectable()
export class TenantGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantedRequest>();
    const organizationId = request.headers['x-matelio-organization'];
    if (!organizationId || typeof organizationId !== 'string') {
      throw new BadRequestException('Missing X-Matelio-Organization header');
    }
    const membership = await prisma.organizationMember.findUnique({
      where: { userId_organizationId: { userId: request.user.id, organizationId } },
    });
    if (!membership) {
      throw new NotFoundException('Organization not found');
    }
    request.tenant = { organizationId, role: membership.role, userId: request.user.id };
    return true;
  }
}
