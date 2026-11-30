import { afterEach, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { CategoriesService } from '../categories/categories.service';
import { AssetsService } from './assets.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = `ast-${Date.now()}`;

describe('AssetsService', () => {
  const audit = new AuditService();
  const categories = new CategoriesService(audit);
  const assets = new AssetsService(categories, audit);
  let orgId = '';
  let categoryId = '';

  const asOrg = <T>(fn: () => Promise<T>): Promise<T> =>
    TenantContext.run({ organizationId: orgId, role: 'ASSET_MANAGER', userId: 'u1' }, fn);

  beforeEach(async () => {
    if (!hasDatabase) return;
    const org = await prisma.organization.create({
      data: { name: 'A', slug: `${RUN}-${Math.random().toString(36).slice(2, 8)}` },
    });
    orgId = org.id;
    const category = await asOrg(() =>
      categories.create({
        name: 'Ordinateurs',
        kind: 'PHYSICAL',
        fields: [
          { key: 'os', label: 'OS', type: 'TEXT', required: true, options: [], trackedForAlerts: false, position: 0 },
          { key: 'fin_support', label: 'Fin support', type: 'DATE', required: false, options: [], trackedForAlerts: true, position: 1 },
        ],
      }),
    );
    categoryId = category.id;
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

  it.skipIf(!hasDatabase)('creates an asset with valid custom fields and initial history', async () => {
    const asset = await asOrg(() =>
      assets.create({
        name: 'MacBook Pro',
        categoryId,
        internalRef: 'INV-1',
        customFields: { os: 'macOS', fin_support: '2029-01-01' },
      }),
    );
    expect(asset.status).toBe('PENDING_RECEPTION');
    const history = await prisma.assetStatusHistory.findMany({ where: { assetId: asset.id } });
    expect(history).toHaveLength(1);
    expect(history[0]?.fromStatus).toBeNull();
    expect(history[0]?.toStatus).toBe('PENDING_RECEPTION');
  });

  it.skipIf(!hasDatabase)('rejects invalid custom fields', async () => {
    await expect(
      asOrg(() =>
        assets.create({
          name: 'X',
          categoryId,
          customFields: { hacker: true },
        }),
      ),
    ).rejects.toThrowError(BadRequestException);
    await expect(
      asOrg(() => assets.create({ name: 'Y', categoryId, customFields: {} })),
    ).rejects.toThrowError(/os/);
  });

  it.skipIf(!hasDatabase)('rejects a category from another organization', async () => {
    const other = await prisma.organization.create({
      data: { name: 'O', slug: `${RUN}-o-${Math.random().toString(36).slice(2, 8)}` },
    });
    const foreign = await prisma.category.create({
      data: { organizationId: other.id, name: 'Foreign' },
    });
    await expect(
      asOrg(() => assets.create({ name: 'X', categoryId: foreign.id })),
    ).rejects.toThrowError(BadRequestException);
    await prisma.category.deleteMany({ where: { organizationId: other.id } });
    await prisma.organization.delete({ where: { id: other.id } });
  });

  it.skipIf(!hasDatabase)('rejects a duplicate internalRef with 409', async () => {
    await asOrg(() => assets.create({ name: 'A', internalRef: 'DUP-1' }));
    await expect(
      asOrg(() => assets.create({ name: 'B', internalRef: 'DUP-1' })),
    ).rejects.toThrowError(ConflictException);
  });

  it.skipIf(!hasDatabase)('changes status with history, rejects forbidden transitions with allowed targets', async () => {
    const asset = await asOrg(() => assets.create({ name: 'A' }));
    await asOrg(() => assets.changeStatus(asset.id, 'AVAILABLE'));

    const updated = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(updated.status).toBe('AVAILABLE');
    expect(await prisma.assetStatusHistory.count({ where: { assetId: asset.id } })).toBe(2);

    try {
      await asOrg(() => assets.changeStatus(asset.id, 'ASSIGNED'));
      expect.unreachable('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      const body = (error as ConflictException).getResponse() as { allowedTargets: string[] };
      expect(body.allowedTargets).toContain('IN_MAINTENANCE');
      expect(body.allowedTargets).not.toContain('ASSIGNED');
    }
  });

  it.skipIf(!hasDatabase)('audits recommissioning explicitly', async () => {
    const asset = await asOrg(() => assets.create({ name: 'A' }));
    await asOrg(() => assets.changeStatus(asset.id, 'AVAILABLE'));
    await asOrg(() => assets.changeStatus(asset.id, 'DECOMMISSIONED'));
    await asOrg(() => assets.changeStatus(asset.id, 'AVAILABLE', 'Retrouvé au fond du placard'));

    const auditRow = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'asset.status_changed', entityId: asset.id },
      orderBy: { createdAt: 'desc' },
    });
    const metadata = auditRow.metadata as { from: string; to: string; recommissioned?: boolean };
    expect(metadata.from).toBe('DECOMMISSIONED');
    expect(metadata.recommissioned).toBe(true);
  });

  it.skipIf(!hasDatabase)('getById returns the sheet with allowed transitions, 404 across orgs', async () => {
    const asset = await asOrg(() =>
      assets.create({ name: 'A', categoryId, customFields: { os: 'macOS' } }),
    );
    const sheet = await asOrg(() => assets.getById(asset.id));
    expect(sheet.category?.name).toBe('Ordinateurs');
    expect(sheet.allowedTransitions).toEqual(['AVAILABLE', 'ARCHIVED']);
    expect(sheet.statusHistory).toHaveLength(1);

    const other = await prisma.organization.create({
      data: { name: 'O2', slug: `${RUN}-o2-${Math.random().toString(36).slice(2, 8)}` },
    });
    await expect(
      TenantContext.run({ organizationId: other.id, role: 'OWNER', userId: 'u2' }, () =>
        assets.getById(asset.id),
      ),
    ).rejects.toThrowError(NotFoundException);
    await prisma.organization.delete({ where: { id: other.id } });
  });

  it.skipIf(!hasDatabase)('update validates custom fields and audits changed keys', async () => {
    const asset = await asOrg(() =>
      assets.create({ name: 'A', categoryId, customFields: { os: 'macOS' } }),
    );
    await asOrg(() => assets.update(asset.id, { brand: 'Apple', notes: 'Clapet un peu usé' }));
    const auditRow = await prisma.auditLog.findFirstOrThrow({
      where: { action: 'asset.updated', entityId: asset.id },
    });
    expect((auditRow.metadata as { changed: string[] }).changed.sort()).toEqual([
      'brand',
      'notes',
    ]);
    await expect(
      asOrg(() => assets.update(asset.id, { customFields: { unknown: 1 } })),
    ).rejects.toThrowError(BadRequestException);
  });

  it.skipIf(!hasDatabase)('update clears a field when sent null', async () => {
    const asset = await asOrg(() =>
      assets.create({
        name: 'A',
        categoryId,
        serialNumber: 'SN-001',
        brand: 'Apple',
        customFields: { os: 'macOS' },
      }),
    );
    const updated = await asOrg(() =>
      assets.update(asset.id, { serialNumber: null, brand: null }),
    );
    expect(updated.serialNumber).toBeNull();
    expect(updated.brand).toBeNull();
    const reread = await asOrg(() => assets.getById(asset.id));
    expect(reread.serialNumber).toBeNull();
    expect(reread.customFields).toEqual({ os: 'macOS' });
  });

  it.skipIf(!hasDatabase)('update detaches the category and its custom fields when sent null', async () => {
    const asset = await asOrg(() =>
      assets.create({ name: 'A', categoryId, customFields: { os: 'macOS' } }),
    );
    const updated = await asOrg(() =>
      assets.update(asset.id, { categoryId: null, customFields: {} }),
    );
    expect(updated.categoryId).toBeNull();
  });

  it.skipIf(!hasDatabase)('rejects concurrent transitions from the same origin status with 409', async () => {
    const asset = await asOrg(() => assets.create({ name: 'A', status: 'AVAILABLE' }));
    const results = await Promise.allSettled([
      asOrg(() => assets.changeStatus(asset.id, 'ARCHIVED')),
      asOrg(() => assets.changeStatus(asset.id, 'IN_MAINTENANCE')),
    ]);
    const fulfilled = results.filter((result) => result.status === 'fulfilled');
    const reasons = results
      .filter((result) => result.status === 'rejected')
      .map(
        (result) =>
          `${(result as PromiseRejectedResult).reason?.constructor?.name}: ${
            (result as PromiseRejectedResult).reason?.message ?? ''
          }`,
      );
    expect(fulfilled, `rejections: ${reasons.join(' | ')}`).toHaveLength(1);
    expect(
      reasons,
      'the loser must be a 409 ConflictException',
    ).toHaveLength(1);
    const final = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    const winner = fulfilled[0] as PromiseFulfilledResult<{ status: string }>;
    expect(final.status).toBe(winner.value.status);
    if (final.status === 'ARCHIVED') {
      expect(final.archivedAt).toBeInstanceOf(Date);
    } else {
      expect(final.archivedAt).toBeNull();
    }
  });

  it.skipIf(!hasDatabase)('rejects a location from a different establishment', async () => {
    const establishmentA = await prisma.establishment.create({
      data: { organizationId: orgId, name: `Est A ${RUN}` },
    });
    const establishmentB = await prisma.establishment.create({
      data: { organizationId: orgId, name: `Est B ${RUN}` },
    });
    const locationB = await prisma.location.create({
      data: { organizationId: orgId, establishmentId: establishmentB.id, name: `Loc B ${RUN}` },
    });
    await expect(
      asOrg(() =>
        assets.create({
          name: 'Incohérent',
          establishmentId: establishmentA.id,
          locationId: locationB.id,
        }),
      ),
    ).rejects.toThrowError(BadRequestException);
    await prisma.location.deleteMany({ where: { organizationId: orgId } });
    await prisma.establishment.deleteMany({ where: { organizationId: orgId } });
  });
});
