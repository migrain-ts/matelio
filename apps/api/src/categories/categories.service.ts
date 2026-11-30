import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { prisma, Prisma, type AssetKind, type Category, type CategoryField } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import type { CategoryFieldDef } from './custom-fields.validator';

export interface FieldInput {
  key: string;
  label: string;
  type: CategoryField['type'];
  required: boolean;
  options: string[];
  trackedForAlerts: boolean;
  position: number;
}

export interface CategoryInput {
  name: string;
  kind: AssetKind;
  fields: FieldInput[];
}

export interface CategoryUpdate {
  name?: string | undefined;
  kind?: AssetKind | undefined;
  fields?: FieldInput[] | undefined;
}

export type CategoryWithFields = Category & { fields: CategoryField[] };

@Injectable()
export class CategoriesService {
  constructor(private readonly audit: AuditService) {}

  async list(): Promise<CategoryWithFields[]> {
    const { organizationId } = TenantContext.get();
    return prisma.category.findMany({
      where: { organizationId, archivedAt: null },
      include: { fields: { orderBy: { position: 'asc' } } },
      orderBy: { name: 'asc' },
    });
  }

  async create(input: CategoryInput): Promise<CategoryWithFields> {
    const { organizationId, userId } = TenantContext.get();
    this.assertFieldsValid(input.fields);
    try {
      return await prisma.$transaction(async (tx) => {
        const category = await tx.category.create({
          data: {
            organizationId,
            name: input.name,
            kind: input.kind,
            fields: { create: input.fields },
          },
          include: { fields: { orderBy: { position: 'asc' } } },
        });
        await this.audit.log(
          {
            organizationId,
            actorUserId: userId,
            action: 'category.created',
            entityType: 'Category',
            entityId: category.id,
            metadata: { name: input.name, kind: input.kind },
          },
          tx,
        );
        return category;
      });
    } catch (error) {
      throw this.translateUnique(error, 'A category with this name already exists');
    }
  }

  async update(
    id: string,
    input: CategoryUpdate,
  ): Promise<CategoryWithFields> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.category.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Category not found');
    }
    if (input.fields) {
      this.assertFieldsValid(input.fields);
    }
    try {
      return await prisma.$transaction(async (tx) => {
        if (input.fields) {
          await tx.categoryField.deleteMany({ where: { categoryId: id } });
          await tx.categoryField.createMany({
            data: input.fields.map((field) => ({ ...field, categoryId: id })),
          });
        }
        const category = await tx.category.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.kind !== undefined ? { kind: input.kind } : {}),
          },
          include: { fields: { orderBy: { position: 'asc' } } },
        });
        await this.audit.log(
          {
            organizationId,
            actorUserId: userId,
            action: 'category.updated',
            entityType: 'Category',
            entityId: id,
            metadata: { changed: Object.keys(input) },
          },
          tx,
        );
        return category;
      });
    } catch (error) {
      throw this.translateUnique(error, 'A category with this name already exists');
    }
  }

  async archive(id: string): Promise<void> {
    const { organizationId, userId } = TenantContext.get();
    const existing = await prisma.category.findFirst({
      where: { id, organizationId, archivedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Category not found');
    }
    const activeAssets = await prisma.asset.count({
      where: { categoryId: id, archivedAt: null },
    });
    if (activeAssets > 0) {
      throw new ConflictException('Category still used by active assets');
    }
    await prisma.$transaction(async (tx) => {
      await tx.category.update({ where: { id }, data: { archivedAt: new Date() } });
      await this.audit.log(
        {
          organizationId,
          actorUserId: userId,
          action: 'category.archived',
          entityType: 'Category',
          entityId: id,
        },
        tx,
      );
    });
  }

  async getFieldDefs(
    categoryId: string,
    tx: Prisma.TransactionClient = prisma,
  ): Promise<CategoryFieldDef[]> {
    const { organizationId } = TenantContext.get();
    const category = await tx.category.findFirst({
      where: { id: categoryId, organizationId, archivedAt: null },
      include: { fields: { orderBy: { position: 'asc' } } },
    });
    if (!category) {
      throw new BadRequestException('Unknown category');
    }
    return category.fields.map((field) => ({
      key: field.key,
      label: field.label,
      type: field.type,
      required: field.required,
      options: field.options,
      trackedForAlerts: field.trackedForAlerts,
    }));
  }

  private assertFieldsValid(fields: FieldInput[]): void {
    const keys = new Set<string>();
    for (const field of fields) {
      if (keys.has(field.key)) {
        throw new BadRequestException(`Duplicate field key: ${field.key}`);
      }
      keys.add(field.key);
      if (field.type === 'SELECT' && field.options.length === 0) {
        throw new BadRequestException(`SELECT field ${field.key} requires options`);
      }
      if (field.trackedForAlerts && field.type !== 'DATE') {
        throw new BadRequestException(
          `Field ${field.key}: trackedForAlerts is only valid on DATE fields`,
        );
      }
    }
  }

  private translateUnique(error: unknown, message: string): unknown {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return new ConflictException(message);
    }
    return error;
  }
}
