import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma, Prisma, type Establishment } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';

export interface EstablishmentInput {
  name: string;
  address?: string | undefined;
  description?: string | undefined;
}

@Injectable()
export class EstablishmentsService {
  constructor(private readonly audit: AuditService) {}

  async list(): Promise<Establishment[]> {
    const { organizationId } = TenantContext.get();
    return prisma.establishment.findMany({
      where: { organizationId, archivedAt: null },
      orderBy: { name: 'asc' },
    });
  }

  async create(input: EstablishmentInput): Promise<Establishment> {
    const { organizationId, userId } = TenantContext.get();
    try {
      return await prisma.$transaction(async (tx) => {
        const establishment = await tx.establishment.create({
          data: {
            organizationId,
            name: input.name,
            ...(input.address !== undefined ? { address: input.address } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
          },
        });
        await this.audit.log(
          {
            organizationId,
            actorUserId: userId,
            action: 'establishment.created',
            entityType: 'Establishment',
            entityId: establishment.id,
            metadata: { name: input.name },
          },
          tx,
        );
        return establishment;
      });
    } catch (error) {
      throw translateUnique(error, 'An establishment with this name already exists');
    }
  }

  async update(id: string, input: Partial<EstablishmentInput>): Promise<Establishment> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.establishment.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Establishment not found');
    }
    try {
      return await prisma.$transaction(async (tx) => {
        const establishment = await tx.establishment.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.address !== undefined ? { address: input.address } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
          },
        });
        await this.audit.log(
          {
            organizationId,
            actorUserId: userId,
            action: 'establishment.updated',
            entityType: 'Establishment',
            entityId: id,
            metadata: { changed: Object.keys(input) },
          },
          tx,
        );
        return establishment;
      });
    } catch (error) {
      throw translateUnique(error, 'An establishment with this name already exists');
    }
  }

  async archive(id: string): Promise<void> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.establishment.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Establishment not found');
    }
    const activeAssets = await prisma.asset.count({
      where: { establishmentId: id, archivedAt: null },
    });
    if (activeAssets > 0) {
      throw new ConflictException('Establishment still used by active assets');
    }
    await prisma.$transaction(async (tx) => {
      await tx.establishment.update({ where: { id }, data: { archivedAt: new Date() } });
      await this.audit.log(
        {
          organizationId,
          actorUserId: userId,
          action: 'establishment.archived',
          entityType: 'Establishment',
          entityId: id,
        },
        tx,
      );
    });
  }
}

export function translateUnique(error: unknown, message: string): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return new ConflictException(message);
  }
  return error;
}
