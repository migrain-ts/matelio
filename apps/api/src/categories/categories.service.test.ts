import { afterEach, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { CategoriesService } from './categories.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = `cat-${Date.now()}`;

describe('CategoriesService', () => {
  const service = new CategoriesService(new AuditService());
  let orgId = '';

  const asOrg = <T>(fn: () => Promise<T>): Promise<T> =>
    TenantContext.run({ organizationId: orgId, role: 'OWNER', userId: 'u1' }, fn);

  beforeEach(async () => {
    if (!hasDatabase) return;
    const org = await prisma.organization.create({
      data: { name: 'C', slug: `${RUN}-${Math.random().toString(36).slice(2, 8)}` },
    });
    orgId = org.id;
  });

  afterEach(async () => {
    if (!hasDatabase) return;
    await prisma.auditLog.deleteMany({});
    await prisma.assetStatusHistory.deleteMany({});
    await prisma.asset.deleteMany({});
    await prisma.category.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('creates a category with fields and lists it', async () => {
    await asOrg(() =>
      service.create({
        name: 'Ordinateurs',
        kind: 'PHYSICAL',
        fields: [
          { key: 'os', label: 'OS', type: 'TEXT', required: true, options: [], trackedForAlerts: false, position: 0 },
          { key: 'fin_support', label: 'Fin de support', type: 'DATE', required: false, options: [], trackedForAlerts: true, position: 1 },
        ],
      }),
    );
    const list = await asOrg(() => service.list());
    expect(list).toHaveLength(1);
    expect(list[0]?.fields).toHaveLength(2);
    expect(list[0]?.fields[1]?.trackedForAlerts).toBe(true);
  });

  it.skipIf(!hasDatabase)('rejects duplicate field keys and trackedForAlerts on non-DATE', async () => {
    await expect(
      asOrg(() =>
        service.create({
          name: 'X',
          kind: 'PHYSICAL',
          fields: [
            { key: 'a', label: 'A', type: 'TEXT', required: false, options: [], trackedForAlerts: false, position: 0 },
            { key: 'a', label: 'A2', type: 'TEXT', required: false, options: [], trackedForAlerts: false, position: 1 },
          ],
        }),
      ),
    ).rejects.toThrowError(BadRequestException);

    await expect(
      asOrg(() =>
        service.create({
          name: 'Y',
          kind: 'PHYSICAL',
          fields: [
            { key: 'b', label: 'B', type: 'TEXT', required: false, options: [], trackedForAlerts: true, position: 0 },
          ],
        }),
      ),
    ).rejects.toThrowError(BadRequestException);
  });

  it.skipIf(!hasDatabase)('rejects a SELECT field without options', async () => {
    await expect(
      asOrg(() =>
        service.create({
          name: 'Z',
          kind: 'PHYSICAL',
          fields: [
            { key: 's', label: 'S', type: 'SELECT', required: false, options: [], trackedForAlerts: false, position: 0 },
          ],
        }),
      ),
    ).rejects.toThrowError(BadRequestException);
  });

  it.skipIf(!hasDatabase)('replaces fields wholesale on update', async () => {
    const created = await asOrg(() =>
      service.create({
        name: 'Ecrans',
        kind: 'PHYSICAL',
        fields: [{ key: 'taille', label: 'Taille', type: 'TEXT', required: false, options: [], trackedForAlerts: false, position: 0 }],
      }),
    );
    await asOrg(() =>
      service.update(created.id, {
        fields: [{ key: 'hdmi', label: 'HDMI', type: 'BOOLEAN', required: false, options: [], trackedForAlerts: false, position: 0 }],
      }),
    );
    const list = await asOrg(() => service.list());
    expect(list[0]?.fields.map((f) => f.key)).toEqual(['hdmi']);
  });

  it.skipIf(!hasDatabase)('refuses to archive a category still used by an asset', async () => {
    const created = await asOrg(() => service.create({ name: 'Serveurs', kind: 'PHYSICAL', fields: [] }));
    await prisma.asset.create({
      data: { organizationId: orgId, categoryId: created.id, name: 'SRV-1' },
    });
    await expect(asOrg(() => service.archive(created.id))).rejects.toThrowError(ConflictException);
  });

  it.skipIf(!hasDatabase)('returns 404 for another organization category', async () => {
    await expect(asOrg(() => service.update('nope', { name: 'X' }))).rejects.toThrowError(
      NotFoundException,
    );
  });

  it.skipIf(!hasDatabase)('getFieldDefs returns the defs for the assets service', async () => {
    const created = await asOrg(() =>
      service.create({
        name: 'Licences',
        kind: 'NON_PHYSICAL',
        fields: [{ key: 'expiration', label: 'Expiration', type: 'DATE', required: true, options: [], trackedForAlerts: true, position: 0 }],
      }),
    );
    const defs = await asOrg(() => service.getFieldDefs(created.id));
    expect(defs).toHaveLength(1);
    expect(defs[0]?.key).toBe('expiration');
  });

  it.skipIf(!hasDatabase)('reports a duplicate field key distinctly from a duplicate name', async () => {
    const error = await asOrg(() =>
      service.create({
        name: 'Doublons',
        kind: 'PHYSICAL',
        fields: [
          { key: 'os', label: 'OS', type: 'TEXT', required: false, options: [], trackedForAlerts: false, position: 0 },
          { key: 'os', label: 'OS bis', type: 'TEXT', required: false, options: [], trackedForAlerts: false, position: 1 },
        ],
      }),
    ).catch((caught: Error) => caught);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as Error).message).toMatch(/Duplicate field key/);
  });
});
