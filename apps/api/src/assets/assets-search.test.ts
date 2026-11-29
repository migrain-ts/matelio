import { afterEach, afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { CategoriesService } from '../categories/categories.service';
import { AssetsService } from './assets.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = `srch-${Date.now()}`;

describe('AssetsService.list (search/filters/pagination)', () => {
  const audit = new AuditService();
  const categories = new CategoriesService(audit);
  const assets = new AssetsService(categories, audit);
  let orgId = '';
  let laptopsId = '';
  let screensId = '';

  const asOrg = <T>(fn: () => Promise<T>): Promise<T> =>
    TenantContext.run({ organizationId: orgId, role: 'OWNER', userId: 'u1' }, fn);

  beforeEach(async () => {
    if (!hasDatabase) return;
    const org = await prisma.organization.create({
      data: { name: 'S', slug: `${RUN}-${Math.random().toString(36).slice(2, 8)}` },
    });
    orgId = org.id;
    const laptops = await asOrg(() => categories.create({ name: 'Portables', kind: 'PHYSICAL', fields: [] }));
    const screens = await asOrg(() => categories.create({ name: 'Ecrans', kind: 'PHYSICAL', fields: [] }));
    laptopsId = laptops.id;
    screensId = screens.id;

    for (let index = 1; index <= 10; index += 1) {
      await prisma.asset.create({
        data: {
          organizationId: orgId,
          categoryId: laptopsId,
          name: `MacBook ${String(index).padStart(2, '0')}`,
          internalRef: `MB-${index}`,
          serialNumber: `SN-ALPHA-${index}`,
          status: index <= 7 ? 'AVAILABLE' : 'IN_MAINTENANCE',
        },
      });
    }
    for (let index = 1; index <= 5; index += 1) {
      await prisma.asset.create({
        data: {
          organizationId: orgId,
          categoryId: screensId,
          name: `Dell Ecran ${index}`,
          serialNumber: `sn-beta-${index}`,
          status: 'AVAILABLE',
        },
      });
    }
    await prisma.asset.create({
      data: { organizationId: orgId, name: 'Vieux serveur', status: 'ARCHIVED', archivedAt: new Date() },
    });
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

  it.skipIf(!hasDatabase)('finds by partial serial number, case-insensitive', async () => {
    const result = await asOrg(() => assets.list({ q: 'Sn-Alpha-3' }));
    expect(result.total).toBe(1);
    expect(result.items[0]?.name).toBe('MacBook 03');
  });

  it.skipIf(!hasDatabase)('combines status and category filters', async () => {
    const result = await asOrg(() =>
      assets.list({ status: 'AVAILABLE', categoryId: laptopsId }),
    );
    expect(result.total).toBe(7);
    expect(result.items.every((item) => item.status === 'AVAILABLE')).toBe(true);
  });

  it.skipIf(!hasDatabase)('paginates with an exact total', async () => {
    const page1 = await asOrg(() => assets.list({ page: 1, pageSize: 10, sort: 'name', dir: 'asc' }));
    const page2 = await asOrg(() => assets.list({ page: 2, pageSize: 10, sort: 'name', dir: 'asc' }));
    expect(page1.total).toBe(15);
    expect(page1.items).toHaveLength(10);
    expect(page2.items).toHaveLength(5);
    const names = new Set([...page1.items, ...page2.items].map((item) => item.id));
    expect(names.size).toBe(15);
  });

  it.skipIf(!hasDatabase)('sorts by name descending', async () => {
    const result = await asOrg(() =>
      assets.list({ categoryId: laptopsId, sort: 'name', dir: 'desc', pageSize: 3 }),
    );
    expect(result.items[0]?.name).toBe('MacBook 10');
    expect(result.items[2]?.name).toBe('MacBook 08');
  });

  it.skipIf(!hasDatabase)('excludes archived assets unless status=ARCHIVED', async () => {
    const all = await asOrg(() => assets.list({}));
    expect(all.total).toBe(15);
    const archived = await asOrg(() => assets.list({ status: 'ARCHIVED' }));
    expect(archived.total).toBe(1);
    expect(archived.items[0]?.name).toBe('Vieux serveur');
  });

  it.skipIf(!hasDatabase)('searches by name and internalRef too', async () => {
    const byName = await asOrg(() => assets.list({ q: 'dell ecran' }));
    expect(byName.total).toBe(5);
    const byRef = await asOrg(() => assets.list({ q: 'mb-7' }));
    expect(byRef.total).toBe(1);
  });
});
