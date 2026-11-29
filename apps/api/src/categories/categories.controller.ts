import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { z } from 'zod';
import { AssetKind, FieldType } from '@matelio/database';
import { ZodPipe } from '../common/zod.pipe';
import { UseTenant } from '../tenancy/use-tenant.decorator';
import { RequiresRole } from '../tenancy/requires-role.decorator';
import { CategoriesService } from './categories.service';

const fieldSchema = z.object({
  key: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/)
    .max(60),
  label: z.string().min(1).max(80),
  type: z.nativeEnum(FieldType),
  required: z.boolean().default(false),
  options: z.array(z.string().min(1)).default([]),
  trackedForAlerts: z.boolean().default(false),
  position: z.number().int().min(0).default(0),
});

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.nativeEnum(AssetKind).default('PHYSICAL'),
  fields: z.array(fieldSchema).default([]),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  kind: z.nativeEnum(AssetKind).optional(),
  fields: z.array(fieldSchema).optional(),
});

@Controller('organizations/current/categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @UseTenant()
  list() {
    return this.categories.list();
  }

  @Post()
  @UseTenant()
  @RequiresRole('OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER')
  create(@Body(new ZodPipe(createSchema)) body: z.infer<typeof createSchema>) {
    return this.categories.create(body);
  }

  @Patch(':id')
  @UseTenant()
  @RequiresRole('OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER')
  update(@Param('id') id: string, @Body(new ZodPipe(updateSchema)) body: z.infer<typeof updateSchema>) {
    return this.categories.update(id, body);
  }

  @Post(':id/archive')
  @UseTenant()
  @RequiresRole('OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER')
  async archive(@Param('id') id: string) {
    await this.categories.archive(id);
    return { archived: true };
  }
}
