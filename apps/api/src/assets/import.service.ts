import { BadRequestException, Injectable } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';

export const IMPORTABLE_FIELDS = [
  'name',
  'internalRef',
  'serialNumber',
  'description',
  'brand',
  'model',
  'manufacturer',
  'category',
  'establishment',
  'location',
  'purchaseDate',
  'purchasePrice',
  'supplierName',
  'warrantyEndDate',
] as const;

export interface ImportPreviewRow {
  line: number;
  status: 'new' | 'duplicate' | 'invalid';
  reason?: string;
  data: Record<string, unknown>;
}

export interface ImportPreview {
  rows: ImportPreviewRow[];
  summary: { total: number; new: number; duplicates: number; invalid: number };
}

export interface ImportCommitReport {
  created: number;
  skippedDuplicates: number;
  invalid: number;
}

@Injectable()
export class ImportService {
  constructor(private readonly audit: AuditService) {}

  async commit(buffer: Buffer, mapping: Record<string, string>): Promise<ImportCommitReport> {
    const { organizationId, userId } = TenantContext.get();
    const preview = await this.parseAndClassify(buffer, mapping);
    const newRows = preview.rows.filter((row) => row.status === 'new');

    const CHUNK = 200;
    for (let start = 0; start < newRows.length; start += CHUNK) {
      const chunk = newRows.slice(start, start + CHUNK);
      await prisma.$transaction(async (tx) => {
        for (const row of chunk) {
          const asset = await tx.asset.create({
            data: {
              organizationId,
              name: row.data['name'] as string,
              internalRef: (row.data['internalRef'] as string | undefined) ?? null,
              serialNumber: (row.data['serialNumber'] as string | undefined) ?? null,
              description: (row.data['description'] as string | undefined) ?? null,
              brand: (row.data['brand'] as string | undefined) ?? null,
              model: (row.data['model'] as string | undefined) ?? null,
              manufacturer: (row.data['manufacturer'] as string | undefined) ?? null,
              categoryId: (row.data['categoryId'] as string | undefined) ?? null,
              supplierName: (row.data['supplierName'] as string | undefined) ?? null,
              purchasePriceCents: (row.data['purchasePriceCents'] as number | undefined) ?? null,
              purchaseDate: row.data['purchaseDate']
                ? new Date(row.data['purchaseDate'] as string)
                : null,
              warrantyEndDate: row.data['warrantyEndDate']
                ? new Date(row.data['warrantyEndDate'] as string)
                : null,
              status: 'AVAILABLE',
            },
          });
          await tx.assetStatusHistory.create({
            data: {
              assetId: asset.id,
              organizationId,
              fromStatus: null,
              toStatus: 'AVAILABLE',
              actorUserId: userId,
              reason: 'Import CSV',
            },
          });
        }
      });
    }

    if (newRows.length > 0) {
      await this.audit.log({
        organizationId,
        actorUserId: userId,
        action: 'asset.imported',
        entityType: 'Asset',
        metadata: { count: newRows.length },
      });
    }

    return {
      created: newRows.length,
      skippedDuplicates: preview.summary.duplicates,
      invalid: preview.summary.invalid,
    };
  }

  async parseAndClassify(
    buffer: Buffer,
    mapping: Record<string, string>,
  ): Promise<ImportPreview> {
    const { organizationId } = TenantContext.get();

    for (const target of Object.values(mapping)) {
      if (!(IMPORTABLE_FIELDS as readonly string[]).includes(target)) {
        throw new BadRequestException(`Unknown target field: ${target}`);
      }
    }

    const records = this.parseCsv(buffer);

    const headers = Object.keys(records[0] ?? {});
    for (const column of Object.keys(mapping)) {
      if (!headers.includes(column)) {
        throw new BadRequestException(`Mapped column not found in CSV: ${column}`);
      }
    }

    const [existingAssets, categories] = await Promise.all([
      prisma.asset.findMany({
        where: { organizationId },
        select: { internalRef: true, serialNumber: true },
      }),
      prisma.category.findMany({
        where: { organizationId, archivedAt: null },
        select: { id: true, name: true },
      }),
    ]);
    const categoryByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));
    const dbRefs = new Set(
      existingAssets.map((a) => a.internalRef).filter((v): v is string => v !== null),
    );
    const dbSerials = new Set(
      existingAssets.map((a) => a.serialNumber).filter((v): v is string => v !== null),
    );
    const fileRefs = new Set<string>();
    const fileSerials = new Set<string>();

    const lineNumbers = this.realLineNumbers(buffer, records.length);
    const rows: ImportPreviewRow[] = records.map((record, index) => {
      const line = lineNumbers[index] ?? index + 2;
      const data: Record<string, unknown> = {};
      for (const [column, target] of Object.entries(mapping)) {
        const raw = (record[column] ?? '').trim();
        if (raw === '') {
          continue;
        }
        if (target === 'purchasePrice') {
          const cents = parsePriceToCents(raw);
          if (cents === null) {
            return { line, status: 'invalid', reason: `Prix illisible: ${raw}`, data };
          }
          data['purchasePriceCents'] = cents;
        } else if (target === 'purchaseDate' || target === 'warrantyEndDate') {
          const iso = parseDateToIso(raw);
          if (iso === null) {
            return { line, status: 'invalid', reason: `Date illisible: ${raw}`, data };
          }
          data[target] = iso;
        } else if (target === 'category') {
          const categoryId = categoryByName.get(raw.toLowerCase());
          if (!categoryId) {
            return { line, status: 'invalid', reason: `Catégorie inconnue: ${raw}`, data };
          }
          data['categoryId'] = categoryId;
        } else {
          data[target] = raw;
        }
      }

      if (!data['name']) {
        return { line, status: 'invalid', reason: 'Champ name manquant', data };
      }

      const internalRef = data['internalRef'] as string | undefined;
      const serialNumber = data['serialNumber'] as string | undefined;
      if (internalRef && dbRefs.has(internalRef)) {
        return { line, status: 'duplicate', reason: `Référence déjà présente: ${internalRef}`, data };
      }
      if (serialNumber && dbSerials.has(serialNumber)) {
        return {
          line,
          status: 'duplicate',
          reason: `Numéro de série déjà présent: ${serialNumber}`,
          data,
        };
      }
      if (internalRef && fileRefs.has(internalRef)) {
        return {
          line,
          status: 'duplicate',
          reason: `Référence déjà vue plus tôt dans le fichier: ${internalRef}`,
          data,
        };
      }
      if (serialNumber && fileSerials.has(serialNumber)) {
        return {
          line,
          status: 'duplicate',
          reason: `Numéro de série déjà vu plus tôt dans le fichier: ${serialNumber}`,
          data,
        };
      }
      if (internalRef) {
        fileRefs.add(internalRef);
      }
      if (serialNumber) {
        fileSerials.add(serialNumber);
      }
      return { line, status: 'new', data };
    });

    return {
      rows,
      summary: {
        total: rows.length,
        new: rows.filter((row) => row.status === 'new').length,
        duplicates: rows.filter((row) => row.status === 'duplicate').length,
        invalid: rows.filter((row) => row.status === 'invalid').length,
      },
    };
  }

  /** Numéros de lignes réelles des enregistrements (les lignes vides du fichier décalent index+2). */
  private realLineNumbers(buffer: Buffer, count: number): number[] {
    const lines = buffer.toString('utf-8').split(/\r?\n/);
    const result: number[] = [];
    let seen = 0;
    for (let index = 1; index < lines.length && seen < count; index += 1) {
      if ((lines[index] ?? '').trim() === '') {
        continue;
      }
      seen += 1;
      result.push(index + 1);
    }
    return result;
  }

  private parseCsv(buffer: Buffer): Record<string, string>[] {
    const firstLine = buffer.toString('utf-8').split('\n', 1)[0] ?? '';
    const delimiter = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';
    try {
      return parse(buffer, {
        columns: true,
        delimiter,
        trim: true,
        skip_empty_lines: true,
        bom: true,
      }) as Record<string, string>[];
    } catch (error) {
      throw new BadRequestException(
        `CSV illisible: ${error instanceof Error ? error.message : 'format invalide'}`,
      );
    }
  }
}

export function parsePriceToCents(raw: string): number | null {
  const cleaned = raw.replace(/[\s ]/g, '');
  if (cleaned === '' || /[^0-9.,-]/.test(cleaned)) {
    return null;
  }
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normalized: string;
  if (lastComma > -1 && lastDot > -1) {
    const decimalSep = lastComma > lastDot ? ',' : '.';
    const thousandsSep = decimalSep === ',' ? '.' : ',';
    normalized = cleaned.split(thousandsSep).join('');
    if (decimalSep === ',') {
      normalized = normalized.replace(',', '.');
    }
  } else if (lastComma > -1) {
    normalized = cleaned.replace(',', '.');
  } else {
    normalized = cleaned;
  }
  const value = Number(normalized);
  if (Number.isNaN(value) || value < 0) {
    return null;
  }
  return Math.round(value * 100);
}

export function parseDateToIso(raw: string): string | null {
  const french = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (french) {
    const [, day, month, year] = french;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (
      date.getUTCFullYear() !== Number(year) ||
      date.getUTCMonth() !== Number(month) - 1 ||
      date.getUTCDate() !== Number(day)
    ) {
      return null;
    }
    return date.toISOString().slice(0, 10);
  }
  if (!/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:?\d{2})?)?$/.test(raw)) {
    return null;
  }
  const parsed = Date.parse(raw.replace(' ', 'T'));
  if (Number.isNaN(parsed)) {
    return null;
  }
  return new Date(parsed).toISOString().slice(0, 10);
}
