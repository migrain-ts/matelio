import { afterEach, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { EstablishmentsService } from './establishments.service';
import { LocationsService } from './locations.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = `loc-${Date.now()}`;

describe('EstablishmentsService + LocationsService', () => {
  const audit = new AuditService();
  const establishments = new EstablishmentsService(audit);
  const locations = new LocationsService(audit);
  let orgId = '';

  const asOrg = <T>(fn: () => Promise<T>): Promise<T> =>
    TenantContext.run({ organizationId: orgId, role: 'OWNER', userId: 'u1' }, fn);

  beforeEach(async () => {
    if (!hasDatabase) return;
    const org = await prisma.organization.create({
      data: { name: 'L', slug: `${RUN}-${Math.random().toString(36).slice(2, 8)}` },
    });
    orgId = org.id;
  });

  afterEach(async () => {
    if (!hasDatabase) return;
    await prisma.auditLog.deleteMany({});
    await prisma.asset.deleteMany({});
    await prisma.location.deleteMany({});
    await prisma.establishment.deleteMany({});
    await prisma.organization.deleteMany({ where: { id: orgId } });
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('creates establishments and rejects duplicate names with 409', async () => {
    await asOrg(() => establishments.create({ name: 'Siège' }));
    await expect(asOrg(() => establishments.create({ name: 'Siège' }))).rejects.toThrowError(
      ConflictException,
    );
    expect(await asOrg(() => establishments.list())).toHaveLength(1);
  });

  it.skipIf(!hasDatabase)('builds a three-level tree', async () => {
    const site = await asOrg(() => establishments.create({ name: 'Siège' }));
    const bat = await asOrg(() =>
      locations.create({ name: 'Bâtiment A', establishmentId: site.id }),
    );
    const floor = await asOrg(() =>
      locations.create({ name: 'Étage 2', establishmentId: site.id, parentId: bat.id }),
    );
    await asOrg(() =>
      locations.create({ name: 'Bureau 204', establishmentId: site.id, parentId: floor.id }),
    );

    const tree = await asOrg(() => locations.tree());
    expect(tree).toHaveLength(1);
    const root = tree[0]?.roots[0];
    expect(root?.name).toBe('Bâtiment A');
    expect(root?.children[0]?.name).toBe('Étage 2');
    expect(root?.children[0]?.children[0]?.name).toBe('Bureau 204');
  });

  it.skipIf(!hasDatabase)('rejects a parent from another organization', async () => {
    const other = await prisma.organization.create({
      data: { name: 'O', slug: `${RUN}-other-${Math.random().toString(36).slice(2, 8)}` },
    });
    const foreign = await prisma.location.create({
      data: { organizationId: other.id, name: 'Foreign' },
    });
    await expect(
      asOrg(() => locations.create({ name: 'Child', parentId: foreign.id })),
    ).rejects.toThrowError(NotFoundException);
    await prisma.location.deleteMany({ where: { organizationId: other.id } });
    await prisma.organization.delete({ where: { id: other.id } });
  });

  it.skipIf(!hasDatabase)('rejects a reparenting that would create a cycle', async () => {
    const a = await asOrg(() => locations.create({ name: 'A' }));
    const b = await asOrg(() => locations.create({ name: 'B', parentId: a.id }));
    await expect(asOrg(() => locations.update(a.id, { parentId: b.id }))).rejects.toThrowError(
      ConflictException,
    );
  });

  it.skipIf(!hasDatabase)('rejects archiving a location with children or assets', async () => {
    const parent = await asOrg(() => locations.create({ name: 'P' }));
    await asOrg(() => locations.create({ name: 'C', parentId: parent.id }));
    await expect(asOrg(() => locations.archive(parent.id))).rejects.toThrowError(ConflictException);

    const lonely = await asOrg(() => locations.create({ name: 'Lonely' }));
    await prisma.asset.create({
      data: { organizationId: orgId, locationId: lonely.id, name: 'X' },
    });
    await expect(asOrg(() => locations.archive(lonely.id))).rejects.toThrowError(ConflictException);
  });

  it.skipIf(!hasDatabase)('rejects archiving an establishment with active assets', async () => {
    const site = await asOrg(() => establishments.create({ name: 'Usine' }));
    await prisma.asset.create({
      data: { organizationId: orgId, establishmentId: site.id, name: 'Machine' },
    });
    await expect(asOrg(() => establishments.archive(site.id))).rejects.toThrowError(
      ConflictException,
    );
  });
});
