import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  prisma,
  Prisma,
  type Asset,
  type AssetStatus,
  type AssetStatusHistory,
  type Category,
  type CategoryField,
  type Establishment,
  type Location,
} from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { CategoriesService } from '../categories/categories.service';
import { buildFieldsSchema } from '../categories/custom-fields.validator';
import { allowedTargets, canTransition } from './status-transitions';
import { translateUnique } from '../locations/establishments.service';

export interface AssetInput {
  name: string;
  categoryId?: string | null | undefined;
  establishmentId?: string | null | undefined;
  locationId?: string | null | undefined;
  internalRef?: string | null | undefined;
  serialNumber?: string | null | undefined;
  description?: string | null | undefined;
  brand?: string | null | undefined;
  model?: string | null | undefined;
  manufacturer?: string | null | undefined;
  status?: 'PENDING_RECEPTION' | 'AVAILABLE' | undefined;
  purchaseDate?: Date | null | undefined;
  purchasePriceCents?: number | null | undefined;
  currency?: string | undefined;
  supplierName?: string | null | undefined;
  warrantyEndDate?: Date | null | undefined;
  notes?: string | null | undefined;
  customFields?: Record<string, unknown> | undefined;
}

export type AssetSheet = Asset & {
  category: (Category & { fields: CategoryField[] }) | null;
  establishment: Establishment | null;
  location: Location | null;
  statusHistory: AssetStatusHistory[];
  allowedTransitions: AssetStatus[];
};

export interface AssetListQuery {
  q?: string | undefined;
  status?: AssetStatus | undefined;
  categoryId?: string | undefined;
  establishmentId?: string | undefined;
  locationId?: string | undefined;
  page?: number | undefined;
  pageSize?: number | undefined;
  sort?: 'name' | 'createdAt' | 'status' | undefined;
  dir?: 'asc' | 'desc' | undefined;
}

export interface AssetListResult {
  items: (Asset & {
    category: { name: string; kind: string } | null;
    establishment: { name: string } | null;
    location: { name: string } | null;
  })[];
  total: number;
  page: number;
  pageSize: number;
}

export function buildAssetWhere(
  organizationId: string,
  query: AssetListQuery,
): Prisma.AssetWhereInput {
  return {
    organizationId,
    ...(query.status ? { status: query.status } : { archivedAt: null }),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.establishmentId ? { establishmentId: query.establishmentId } : {}),
    ...(query.locationId ? { locationId: query.locationId } : {}),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: 'insensitive' } },
            { internalRef: { contains: query.q, mode: 'insensitive' } },
            { serialNumber: { contains: query.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

@Injectable()
export class AssetsService {
  constructor(
    private readonly categories: CategoriesService,
    private readonly audit: AuditService,
  ) {}

  async create(input: AssetInput): Promise<Asset> {
    const { organizationId, userId } = TenantContext.get();
    await this.assertRefsValid(input);
    await this.assertCustomFieldsValid(input.categoryId, input.customFields);
    const status = input.status ?? 'PENDING_RECEPTION';
    try {
      return await prisma.$transaction(async (tx) => {
        const asset = await tx.asset.create({
          data: {
            organizationId,
            name: input.name,
            categoryId: input.categoryId ?? null,
            establishmentId: input.establishmentId ?? null,
            locationId: input.locationId ?? null,
            internalRef: input.internalRef ?? null,
            serialNumber: input.serialNumber ?? null,
            description: input.description ?? null,
            brand: input.brand ?? null,
            model: input.model ?? null,
            manufacturer: input.manufacturer ?? null,
            status,
            purchaseDate: input.purchaseDate ?? null,
            purchasePriceCents: input.purchasePriceCents ?? null,
            currency: input.currency ?? 'EUR',
            supplierName: input.supplierName ?? null,
            warrantyEndDate: input.warrantyEndDate ?? null,
            notes: input.notes ?? null,
            customFields: (input.customFields ?? {}) as Prisma.InputJsonValue,
          },
        });
        await tx.assetStatusHistory.create({
          data: {
            assetId: asset.id,
            organizationId,
            fromStatus: null,
            toStatus: status,
            actorUserId: userId,
          },
        });
        await this.audit.log(
          {
            organizationId,
            actorUserId: userId,
            action: 'asset.created',
            entityType: 'Asset',
            entityId: asset.id,
            metadata: { name: input.name },
          },
          tx,
        );
        return asset;
      });
    } catch (error) {
      throw translateUnique(error, 'An asset with this internal reference already exists');
    }
  }

  async update(id: string, input: Partial<AssetInput>): Promise<Asset> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.asset.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Asset not found');
    }
    await this.assertRefsValid(input);
    if (input.customFields !== undefined || input.categoryId !== undefined) {
      const categoryId =
        input.categoryId !== undefined ? input.categoryId : (existing.categoryId ?? undefined);
      const customFields =
        input.customFields !== undefined
          ? input.customFields
          : (existing.customFields as Record<string, unknown>);
      await this.assertCustomFieldsValid(categoryId, customFields);
    }
    try {
      return await prisma.$transaction(async (tx) => {
        const asset = await tx.asset.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
            ...(input.establishmentId !== undefined
              ? { establishmentId: input.establishmentId }
              : {}),
            ...(input.locationId !== undefined ? { locationId: input.locationId } : {}),
            ...(input.internalRef !== undefined ? { internalRef: input.internalRef } : {}),
            ...(input.serialNumber !== undefined ? { serialNumber: input.serialNumber } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.brand !== undefined ? { brand: input.brand } : {}),
            ...(input.model !== undefined ? { model: input.model } : {}),
            ...(input.manufacturer !== undefined ? { manufacturer: input.manufacturer } : {}),
            ...(input.purchaseDate !== undefined ? { purchaseDate: input.purchaseDate } : {}),
            ...(input.purchasePriceCents !== undefined
              ? { purchasePriceCents: input.purchasePriceCents }
              : {}),
            ...(input.currency !== undefined ? { currency: input.currency } : {}),
            ...(input.supplierName !== undefined ? { supplierName: input.supplierName } : {}),
            ...(input.warrantyEndDate !== undefined
              ? { warrantyEndDate: input.warrantyEndDate }
              : {}),
            ...(input.notes !== undefined ? { notes: input.notes } : {}),
            ...(input.customFields !== undefined
              ? { customFields: input.customFields as Prisma.InputJsonValue }
              : {}),
          },
        });
        await this.audit.log(
          {
            organizationId,
            actorUserId: userId,
            action: 'asset.updated',
            entityType: 'Asset',
            entityId: id,
            metadata: { changed: Object.keys(input) },
          },
          tx,
        );
        return asset;
      });
    } catch (error) {
      throw translateUnique(error, 'An asset with this internal reference already exists');
    }
  }

  async changeStatus(id: string, to: AssetStatus, reason?: string): Promise<Asset> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.asset.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Asset not found');
    }
    if (!canTransition(existing.status, to)) {
      throw new ConflictException({
        message: `Cannot move from ${existing.status} to ${to}`,
        allowedTargets: allowedTargets(existing.status),
      });
    }
    const recommissioned = existing.status === 'DECOMMISSIONED' && to === 'AVAILABLE';
    return prisma.$transaction(async (tx) => {
      const updated = await tx.asset.updateMany({
        where: { id, organizationId, status: existing.status, archivedAt: null },
        data: {
          status: to,
          ...(to === 'ARCHIVED' ? { archivedAt: new Date() } : {}),
        },
      });
      if (updated.count === 0) {
        throw new ConflictException({
          message: `Cannot move from ${existing.status} to ${to}`,
          allowedTargets: allowedTargets(existing.status),
        });
      }
      await tx.assetStatusHistory.create({
        data: {
          assetId: id,
          organizationId,
          fromStatus: existing.status,
          toStatus: to,
          actorUserId: userId,
          reason: reason ?? null,
        },
      });
      await this.audit.log(
        {
          organizationId,
          actorUserId: userId,
          action: 'asset.status_changed',
          entityType: 'Asset',
          entityId: id,
          metadata: {
            from: existing.status,
            to,
            ...(recommissioned ? { recommissioned: true } : {}),
          },
        },
        tx,
      );
      return tx.asset.findUniqueOrThrow({ where: { id } });
    });
  }

  async list(query: AssetListQuery): Promise<AssetListResult> {
    const { organizationId } = TenantContext.get();
    const page = Math.max(query.page ?? 1, 1);
    const pageSize = Math.min(Math.max(query.pageSize ?? 25, 1), 100);
    const where = buildAssetWhere(organizationId, query);
    const [total, items] = await Promise.all([
      prisma.asset.count({ where }),
      prisma.asset.findMany({
        where,
        include: {
          category: { select: { name: true, kind: true } },
          establishment: { select: { name: true } },
          location: { select: { name: true } },
        },
        orderBy: { [query.sort ?? 'createdAt']: query.dir ?? 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);
    return { items, total, page, pageSize };
  }

  async getById(id: string): Promise<AssetSheet> {
    const { organizationId } = TenantContext.get();
    const asset = await prisma.asset.findFirst({
      where: { id, organizationId },
      include: {
        category: { include: { fields: { orderBy: { position: 'asc' } } } },
        establishment: true,
        location: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!asset) {
      throw new NotFoundException('Asset not found');
    }
    return { ...asset, allowedTransitions: allowedTargets(asset.status) };
  }

  async history(id: string): Promise<AssetStatusHistory[]> {
    const { organizationId } = TenantContext.get();
    const asset = await prisma.asset.findFirst({ where: { id, organizationId } });
    if (!asset) {
      throw new NotFoundException('Asset not found');
    }
    return prisma.assetStatusHistory.findMany({
      where: { assetId: id },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async assertRefsValid(input: Partial<AssetInput>): Promise<void> {
    const { organizationId } = TenantContext.get();
    if (input.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: input.categoryId, organizationId, archivedAt: null },
      });
      if (!category) {
        throw new BadRequestException('Unknown category');
      }
    }
    if (input.establishmentId) {
      const establishment = await prisma.establishment.findFirst({
        where: { id: input.establishmentId, organizationId, archivedAt: null },
      });
      if (!establishment) {
        throw new BadRequestException('Unknown establishment');
      }
    }
    if (input.locationId) {
      const location = await prisma.location.findFirst({
        where: { id: input.locationId, organizationId, archivedAt: null },
      });
      if (!location) {
        throw new BadRequestException('Unknown location');
      }
      if (
        input.establishmentId &&
        location.establishmentId &&
        location.establishmentId !== input.establishmentId
      ) {
        throw new BadRequestException(
          'The location does not belong to the selected establishment',
        );
      }
    }
  }

  private async assertCustomFieldsValid(
    categoryId: string | null | undefined,
    customFields: Record<string, unknown> | undefined,
  ): Promise<void> {
    const values = customFields ?? {};
    if (!categoryId) {
      if (Object.keys(values).length > 0) {
        throw new BadRequestException('customFields require a category');
      }
      return;
    }
    const defs = await this.categories.getFieldDefs(categoryId);
    const result = buildFieldsSchema(defs).safeParse(values);
    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ');
      throw new BadRequestException(`Invalid custom fields — ${message}`);
    }
  }
}
