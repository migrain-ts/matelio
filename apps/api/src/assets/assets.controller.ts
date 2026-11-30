import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { z } from 'zod';
import { AssetStatus, type Asset, type AssetStatusHistory } from '@matelio/database';
import { ZodPipe } from '../common/zod.pipe';
import { UseTenant } from '../tenancy/use-tenant.decorator';
import { RequiresRole } from '../tenancy/requires-role.decorator';
import { AssetsService } from './assets.service';
import { ImportService } from './import.service';
import { ExportService } from './export.service';

const isoDate = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})?)?$/,
    'invalid ISO date, expected YYYY-MM-DD',
  )
  .refine((value) => !Number.isNaN(Date.parse(value.replace(' ', 'T'))), 'invalid ISO date')
  .transform((value) => new Date(value));

export const assetSchema = z.object({
  name: z.string().trim().min(1).max(120),
  categoryId: z.string().min(1).nullable().optional(),
  establishmentId: z.string().min(1).nullable().optional(),
  locationId: z.string().min(1).nullable().optional(),
  internalRef: z.string().max(120).nullable().optional(),
  serialNumber: z.string().max(120).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  brand: z.string().max(80).nullable().optional(),
  model: z.string().max(80).nullable().optional(),
  manufacturer: z.string().max(80).nullable().optional(),
  status: z.enum(['PENDING_RECEPTION', 'AVAILABLE']).optional(),
  purchaseDate: isoDate.nullable().optional(),
  purchasePriceCents: z.number().int().min(0).nullable().optional(),
  currency: z.string().length(3).optional(),
  supplierName: z.string().max(120).nullable().optional(),
  warrantyEndDate: isoDate.nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  customFields: z.record(z.unknown()).optional(),
});

const statusSchema = z.object({
  toStatus: z.nativeEnum(AssetStatus),
  reason: z.string().max(500).optional(),
});

const listQuerySchema = z.object({
  q: z.string().max(200).optional(),
  status: z.nativeEnum(AssetStatus).optional(),
  categoryId: z.string().optional(),
  establishmentId: z.string().optional(),
  locationId: z.string().optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
  sort: z.enum(['name', 'createdAt', 'status']).optional(),
  dir: z.enum(['asc', 'desc']).optional(),
});

const WRITE_ROLES = ['OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER'] as const;

@Controller('organizations/current/assets')
export class AssetsController {
  constructor(
    private readonly assets: AssetsService,
    private readonly importer: ImportService,
    private readonly exporter: ExportService,
  ) {}

  @Post('import/preview')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  preview(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('mapping') mappingRaw: string | undefined,
  ) {
    return this.importer.parseAndClassify(
      this.requireFile(file).buffer,
      this.parseMapping(mappingRaw),
    );
  }

  @Post('import/commit')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024 } }))
  commit(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('mapping') mappingRaw: string | undefined,
  ) {
    return this.importer.commit(this.requireFile(file).buffer, this.parseMapping(mappingRaw));
  }

  @Get('export.csv')
  @UseTenant()
  async exportCsv(
    @Query(new ZodPipe(listQuerySchema)) query: z.infer<typeof listQuerySchema>,
    @Res() res: Response,
  ) {
    const csv = await this.exporter.exportAssetsCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="matelio-actifs.csv"');
    res.send(csv);
  }

  private requireFile(file: Express.Multer.File | undefined): Express.Multer.File {
    if (!file) {
      throw new BadRequestException('Missing CSV file (field "file")');
    }
    return file;
  }

  private parseMapping(mappingRaw: string | undefined): Record<string, string> {
    try {
      return JSON.parse(mappingRaw ?? '{}') as Record<string, string>;
    } catch {
      throw new BadRequestException('Invalid mapping JSON');
    }
  }

  @Post()
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  create(@Body(new ZodPipe(assetSchema)) body: z.infer<typeof assetSchema>): Promise<Asset> {
    return this.assets.create(body);
  }

  @Get()
  @UseTenant()
  list(@Query(new ZodPipe(listQuerySchema)) query: z.infer<typeof listQuerySchema>) {
    return this.assets.list(query);
  }

  @Get(':id')
  @UseTenant()
  getById(@Param('id') id: string) {
    return this.assets.getById(id);
  }

  @Patch(':id')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  update(@Param('id') id: string, @Body(new ZodPipe(assetSchema.partial())) body: Partial<z.infer<typeof assetSchema>>): Promise<Asset> {
    return this.assets.update(id, body);
  }

  @Post(':id/status')
  @UseTenant()
  @RequiresRole(...WRITE_ROLES)
  changeStatus(
    @Param('id') id: string,
    @Body(new ZodPipe(statusSchema)) body: z.infer<typeof statusSchema>,
  ): Promise<Asset> {
    return this.assets.changeStatus(id, body.toStatus, body.reason);
  }

  @Get(':id/history')
  @UseTenant()
  history(@Param('id') id: string): Promise<AssetStatusHistory[]> {
    return this.assets.history(id);
  }
}
