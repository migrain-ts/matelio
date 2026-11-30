import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma, type Establishment, type Location } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { translateUnique } from './establishments.service';

export interface LocationInput {
  name: string;
  establishmentId?: string | undefined;
  parentId?: string | undefined;
  description?: string | undefined;
}

export interface LocationNode extends Location {
  children: LocationNode[];
}

export interface LocationTreeGroup {
  establishment: Establishment | null;
  roots: LocationNode[];
}

@Injectable()
export class LocationsService {
  constructor(private readonly audit: AuditService) {}

  async tree(): Promise<LocationTreeGroup[]> {
    const { organizationId } = TenantContext.get();
    const [establishments, locations] = await Promise.all([
      prisma.establishment.findMany({
        where: { organizationId, archivedAt: null },
        orderBy: { name: 'asc' },
      }),
      prisma.location.findMany({
        where: { organizationId, archivedAt: null },
        orderBy: { name: 'asc' },
      }),
    ]);

    const nodes = new Map<string, LocationNode>(
      locations.map((location) => [location.id, { ...location, children: [] }]),
    );
    const rootsByEstablishment = new Map<string | null, LocationNode[]>();
    for (const node of nodes.values()) {
      if (node.parentId && nodes.has(node.parentId)) {
        nodes.get(node.parentId)?.children.push(node);
      } else {
        const key = node.establishmentId ?? null;
        rootsByEstablishment.set(key, [...(rootsByEstablishment.get(key) ?? []), node]);
      }
    }

    const groups: LocationTreeGroup[] = establishments.map((establishment) => ({
      establishment,
      roots: rootsByEstablishment.get(establishment.id) ?? [],
    }));
    const orphanRoots = rootsByEstablishment.get(null);
    if (orphanRoots && orphanRoots.length > 0) {
      groups.push({ establishment: null, roots: orphanRoots });
    }
    return groups;
  }

  async create(input: LocationInput): Promise<Location> {
    const { organizationId, userId } = TenantContext.get();
    await this.assertParentValid(input.parentId, input.establishmentId);
    if (input.establishmentId) {
      await this.assertEstablishmentValid(input.establishmentId);
    }
    return prisma.$transaction(async (tx) => {
      const location = await tx.location.create({
        data: {
          organizationId,
          name: input.name,
          establishmentId: input.establishmentId ?? null,
          parentId: input.parentId ?? null,
          description: input.description ?? null,
        },
      });
      await this.audit.log(
        {
          organizationId,
          actorUserId: userId,
          action: 'location.created',
          entityType: 'Location',
          entityId: location.id,
          metadata: { name: input.name },
        },
        tx,
      );
      return location;
    });
  }

  async update(id: string, input: Partial<LocationInput>): Promise<Location> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.location.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Location not found');
    }
    if (input.parentId !== undefined && input.parentId !== null) {
      if (input.parentId === id) {
        throw new ConflictException('A location cannot be its own parent');
      }
      await this.assertParentValid(
        input.parentId,
        input.establishmentId ?? existing.establishmentId ?? undefined,
      );
      await this.assertNoCycle(id, input.parentId);
    }
    if (input.establishmentId) {
      await this.assertEstablishmentValid(input.establishmentId);
    }
    return prisma.$transaction(async (tx) => {
      const location = await tx.location.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.establishmentId !== undefined
            ? { establishmentId: input.establishmentId }
            : {}),
          ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
        },
      });
      await this.audit.log(
        {
          organizationId,
          actorUserId: userId,
          action: 'location.updated',
          entityType: 'Location',
          entityId: id,
          metadata: { changed: Object.keys(input) },
        },
        tx,
      );
      return location;
    });
  }

  async archive(id: string): Promise<void> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.location.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Location not found');
    }
    const children = await prisma.location.count({
      where: { parentId: id, archivedAt: null },
    });
    if (children > 0) {
      throw new ConflictException('Location still has active children');
    }
    const assets = await prisma.asset.count({ where: { locationId: id, archivedAt: null } });
    if (assets > 0) {
      throw new ConflictException('Location still used by active assets');
    }
    await prisma.$transaction(async (tx) => {
      await tx.location.update({ where: { id }, data: { archivedAt: new Date() } });
      await this.audit.log(
        {
          organizationId,
          actorUserId: userId,
          action: 'location.archived',
          entityType: 'Location',
          entityId: id,
        },
        tx,
      );
    });
  }

  private async assertParentValid(
    parentId: string | undefined,
    establishmentId: string | undefined,
  ): Promise<void> {
    if (!parentId) {
      return;
    }
    const { organizationId } = TenantContext.get();
    const parent = await prisma.location.findFirst({
      where: { id: parentId, organizationId, archivedAt: null },
    });
    if (!parent) {
      throw new NotFoundException('Parent location not found');
    }
    if (establishmentId && parent.establishmentId && parent.establishmentId !== establishmentId) {
      throw new ConflictException('Parent location belongs to another establishment');
    }
  }

  private async assertEstablishmentValid(establishmentId: string): Promise<void> {
    const { organizationId } = TenantContext.get();
    const establishment = await prisma.establishment.findFirst({
      where: { id: establishmentId, organizationId, archivedAt: null },
    });
    if (!establishment) {
      throw new NotFoundException('Establishment not found');
    }
  }

  private async assertNoCycle(id: string, newParentId: string): Promise<void> {
    const { organizationId } = TenantContext.get();
    let cursor: string | null = newParentId;
    const seen = new Set<string>();
    while (cursor) {
      if (cursor === id) {
        throw new ConflictException('This reparenting would create a cycle');
      }
      if (seen.has(cursor)) {
        throw new ConflictException('Location hierarchy already contains a cycle');
      }
      seen.add(cursor);
      const parent: { parentId: string | null } | null = await prisma.location.findFirst({
        where: { id: cursor, organizationId },
        select: { parentId: true },
      });
      cursor = parent?.parentId ?? null;
    }
  }
}
