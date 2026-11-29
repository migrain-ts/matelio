import { Injectable } from '@nestjs/common';
import { prisma, type AuditLog, type Prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';

export type AuditAction =
  | 'organization.created'
  | 'member.invited'
  | 'member.role_changed'
  | 'member.removed'
  | 'auth.magic_link_requested'
  | 'auth.logged_in'
  | 'auth.invitation_accepted'
  | 'category.created'
  | 'category.updated'
  | 'category.archived'
  | 'establishment.created'
  | 'establishment.updated'
  | 'establishment.archived'
  | 'location.created'
  | 'location.updated'
  | 'location.archived'
  | 'asset.created'
  | 'asset.updated'
  | 'asset.status_changed'
  | 'asset.imported'
  | 'assets.exported';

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
    const data: Prisma.AuditLogCreateInput = {
      organizationId: entry.organizationId ?? null,
      actorUserId: entry.actorUserId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      ...(entry.metadata !== undefined
        ? { metadata: entry.metadata as Prisma.InputJsonValue }
        : {}),
    };
    await tx.auditLog.create({ data });
  }

  async listCurrent(limit = 50): Promise<AuditLog[]> {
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
