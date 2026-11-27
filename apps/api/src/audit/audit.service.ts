import { Injectable } from '@nestjs/common';
import { prisma, type Prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';

export type AuditAction =
  | 'organization.created'
  | 'member.invited'
  | 'member.role_changed'
  | 'member.removed'
  | 'auth.magic_link_requested'
  | 'auth.logged_in'
  | 'auth.invitation_accepted';

export interface AuditEntry {
  organizationId?: string | null;
  actorUserId?: string;
  action: AuditAction;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

const SENSITIVE_KEY = /token|password|secret/i;

@Injectable()
export class AuditService {
  async log(entry: AuditEntry, tx: Prisma.TransactionClient = prisma): Promise<void> {
    if (entry.metadata) {
      this.assertNoSensitiveKeys(entry.metadata);
    }
    await tx.auditLog.create({
      data: {
        organizationId: entry.organizationId ?? null,
        actorUserId: entry.actorUserId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        metadata: entry.metadata === undefined ? undefined : (entry.metadata as Prisma.InputJsonValue),
      },
    });
  }

  async listCurrent(limit = 50) {
    const { organizationId } = TenantContext.get();
    return prisma.auditLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }

  private assertNoSensitiveKeys(metadata: Record<string, unknown>): void {
    for (const [key, value] of Object.entries(metadata)) {
      if (SENSITIVE_KEY.test(key)) {
        throw new Error(`Audit metadata key not allowed: ${key}`);
      }
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        this.assertNoSensitiveKeys(value as Record<string, unknown>);
      }
    }
  }
}
