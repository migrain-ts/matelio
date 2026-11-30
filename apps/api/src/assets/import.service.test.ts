import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { CategoriesService } from '../categories/categories.service';
import { ImportService, parseDateToIso } from './import.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = `imp-${Date.now()}`;
const fixture = (name: string) => readFileSync(join(__dirname, '..', '..', 'test-fixtures', name));

describe('ImportService.parseAndClassify', () => {
  const audit = new AuditService();
  const categories = new CategoriesService(audit);
  const service = new ImportService(new AuditService());
  let orgId = '';

  const asOrg = <T>(fn: () => Promise<T>): Promise<T> =>
    TenantContext.run({ organizationId: orgId, role: 'OWNER', userId: 'u1' }, fn);

  beforeEach(async () => {
    if (!hasDatabase) return;
    const org = await prisma.organization.create({
      data: { name: 'I', slug: `${RUN}-${Math.random().toString(36).slice(2, 8)}` },
    });
    orgId = org.id;
  });

  afterEach(async () => {
    if (!hasDatabase) return;
    await prisma.auditLog.deleteMany({});
    await prisma.assetStatusHistory.deleteMany({});
    await prisma.asset.deleteMany({});
    await prisma.category.deleteMany({});
    await prisma.organization.deleteMany({ where: { id: orgId } });
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('classifies a valid french csv as new with parsed prices and dates', async () => {
    const mapping = {
      Nom: 'name',
      Référence: 'internalRef',
      Série: 'serialNumber',
      Prix: 'purchasePrice',
      "Date d'achat": 'purchaseDate',
    };
    const preview = await asOrg(() => service.parseAndClassify(fixture('assets-valid.csv'), mapping));
    expect(preview.summary).toEqual({ total: 5, new: 5, duplicates: 0, invalid: 0 });
    const first = preview.rows[0];
    expect(first?.status).toBe('new');
    expect(first?.data['purchasePriceCents']).toBe(249900);
    expect(first?.data['purchaseDate']).toBe('2024-01-15');
    const iso = preview.rows[1];
    expect(iso?.data['purchaseDate']).toBe('2024-02-01');
    const dotted = preview.rows[3];
    expect(dotted?.data['purchasePriceCents']).toBe(129950);
  });

  it.skipIf(!hasDatabase)('flags database and intra-file duplicates, never silently', async () => {
    await prisma.asset.create({
      data: { organizationId: orgId, name: 'Existant', serialNumber: 'SN-DUP' },
    });
    const mapping = { name: 'name', internalRef: 'internalRef', serialNumber: 'serialNumber' };
    const preview = await asOrg(() =>
      service.parseAndClassify(fixture('assets-duplicates.csv'), mapping),
    );
    expect(preview.summary.total).toBe(4);
    expect(preview.summary.new).toBe(2);
    expect(preview.summary.duplicates).toBe(2);
    expect(preview.rows[1]?.status).toBe('duplicate');
    expect(preview.rows[1]?.reason).toContain('SN-DUP');
    expect(preview.rows[2]?.status).toBe('duplicate');
    expect(preview.rows[2]?.reason).toContain('fichier');
    expect(preview.rows[3]?.status).toBe('new');
  });

  it.skipIf(!hasDatabase)('rejects a malformed csv with a readable 400', async () => {
    await expect(
      asOrg(() => service.parseAndClassify(fixture('assets-malformed.csv'), { name: 'name' })),
    ).rejects.toThrowError(BadRequestException);
  });

  it.skipIf(!hasDatabase)('rejects a mapping that references a missing column', async () => {
    await expect(
      asOrg(() =>
        service.parseAndClassify(fixture('assets-valid.csv'), { Inexistante: 'name' }),
      ),
    ).rejects.toThrowError(/Inexistante/);
  });

  it.skipIf(!hasDatabase)('marks rows without a name as invalid', async () => {
    const csv = Buffer.from('name,internalRef\n,INV-1\nValide,INV-2\n', 'utf-8');
    const preview = await asOrg(() =>
      service.parseAndClassify(csv, { name: 'name', internalRef: 'internalRef' }),
    );
    expect(preview.rows[0]?.status).toBe('invalid');
    expect(preview.rows[0]?.reason).toContain('name');
    expect(preview.rows[1]?.status).toBe('new');
  });

  it.skipIf(!hasDatabase)('resolves categories by name and rejects unknown ones', async () => {
    await asOrg(() =>
      categories.create({ name: 'Portables', kind: 'PHYSICAL', fields: [] }),
    );
    const csv = Buffer.from(
      'name,category\nMac,Portables\nTruc,Categorie Inconnue\n',
      'utf-8',
    );
    const preview = await asOrg(() =>
      service.parseAndClassify(csv, { name: 'name', category: 'category' }),
    );
    expect(preview.rows[0]?.status).toBe('new');
    expect(preview.rows[0]?.data['categoryId']).toBeTruthy();
    expect(preview.rows[1]?.status).toBe('invalid');
    expect(preview.rows[1]?.reason).toContain('Categorie Inconnue');
  });

  it.skipIf(!hasDatabase)('commit creates exactly the new rows, re-import creates nothing', async () => {
    await prisma.asset.create({
      data: { organizationId: orgId, name: 'Existant', serialNumber: 'SN-DUP' },
    });
    const mapping = { name: 'name', internalRef: 'internalRef', serialNumber: 'serialNumber' };

    const first = await asOrg(() =>
      service.commit(fixture('assets-duplicates.csv'), mapping),
    );
    expect(first).toEqual({ created: 2, skippedDuplicates: 2, invalid: 0 });

    const created = await prisma.asset.findMany({
      where: { organizationId: orgId, status: 'AVAILABLE' },
      include: { statusHistory: true },
    });
    expect(created).toHaveLength(2);
    expect(created[0]?.statusHistory).toHaveLength(1);

    const auditRow = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'asset.imported' },
    });
    expect((auditRow.metadata as { count: number }).count).toBe(2);

    const second = await asOrg(() =>
      service.commit(fixture('assets-duplicates.csv'), mapping),
    );
    expect(second.created).toBe(0);
    expect(second.skippedDuplicates).toBe(4);
  });

  it.skipIf(!hasDatabase)('counts real file lines when blank lines precede rows', async () => {
    const csv = Buffer.from('Nom,N° de série\r\n\r\nPremier,SN-BLANK-1\r\n\r\nDeuxième,SN-BLANK-2\r\n');
    const preview = await asOrg(() =>
      service.parseAndClassify(csv, { Nom: 'name', 'N° de série': 'serialNumber' }),
    );
    expect(preview.rows.map((row) => row.line)).toEqual([3, 5]);
    expect(preview.summary).toEqual({ total: 2, new: 2, duplicates: 0, invalid: 0 });
  });
});

describe('parseDateToIso', () => {
  it('rejects bare years and loose strings', () => {
    expect(parseDateToIso('2024')).toBeNull();
    expect(parseDateToIso('mai 2024')).toBeNull();
    expect(parseDateToIso('')).toBeNull();
  });

  it('accepts iso dates and datetimes', () => {
    expect(parseDateToIso('2024-05-01')).toBe('2024-05-01');
    expect(parseDateToIso('2024-05-01T10:30:00Z')).toBe('2024-05-01');
  });

  it('accepts french dates', () => {
    expect(parseDateToIso('01/05/2024')).toBe('2024-05-01');
    expect(parseDateToIso('31/02/2024')).toBeNull();
  });
});
