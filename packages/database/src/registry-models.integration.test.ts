import { afterEach, afterAll, describe, expect, it } from 'vitest';
import { prisma } from './client';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = `reg-${Date.now()}`;

describe('asset registry models', () => {
  let orgId = '';

  async function makeOrg() {
    const org = await prisma.organization.create({
      data: { name: 'Reg Org', slug: `${RUN}-${Math.random().toString(36).slice(2, 8)}` },
    });
    orgId = org.id;
    return org;
  }

  afterEach(async () => {
    await prisma.assetStatusHistory.deleteMany({});
    await prisma.asset.deleteMany({});
    await prisma.location.deleteMany({});
    await prisma.establishment.deleteMany({});
    await prisma.categoryField.deleteMany({});
    await prisma.category.deleteMany({});
    await prisma.organization.deleteMany({ where: { slug: { startsWith: RUN } } });
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('creates the full registry chain readable with includes', async () => {
    const org = await makeOrg();
    const category = await prisma.category.create({
      data: {
        organizationId: org.id,
        name: 'Ordinateurs',
        kind: 'PHYSICAL',
        fields: {
          create: [
            { key: 'os', label: 'OS', type: 'TEXT' },
            { key: 'fin_support', label: 'Fin de support', type: 'DATE', trackedForAlerts: true },
          ],
        },
      },
      include: { fields: true },
    });
    expect(category.fields).toHaveLength(2);

    const establishment = await prisma.establishment.create({
      data: { organizationId: org.id, name: 'Siège' },
    });
    const parent = await prisma.location.create({
      data: { organizationId: org.id, establishmentId: establishment.id, name: 'Bâtiment A' },
    });
    const child = await prisma.location.create({
      data: {
        organizationId: org.id,
        establishmentId: establishment.id,
        parentId: parent.id,
        name: 'Étage 2',
      },
    });

    const asset = await prisma.asset.create({
      data: {
        organizationId: org.id,
        categoryId: category.id,
        establishmentId: establishment.id,
        locationId: child.id,
        name: 'MacBook Pro 14',
        internalRef: 'INV-001',
        serialNumber: 'C02XYZ',
        purchasePriceCents: 249900,
        customFields: { os: 'macOS', fin_support: '2029-01-01' },
        statusHistory: { create: { organizationId: org.id, toStatus: 'PENDING_RECEPTION' } },
      },
      include: { category: true, location: true, statusHistory: true },
    });
    expect(asset.category?.name).toBe('Ordinateurs');
    expect(asset.location?.parentId).toBe(parent.id);
    expect(asset.statusHistory).toHaveLength(1);
  });

  it.skipIf(!hasDatabase)('enforces internalRef uniqueness per organization but allows nulls', async () => {
    const org = await makeOrg();
    await prisma.asset.create({ data: { organizationId: org.id, name: 'A', internalRef: 'R-1' } });
    await expect(
      prisma.asset.create({ data: { organizationId: org.id, name: 'B', internalRef: 'R-1' } }),
    ).rejects.toThrowError(/Unique constraint/);
    await prisma.asset.create({ data: { organizationId: org.id, name: 'C' } });
    await prisma.asset.create({ data: { organizationId: org.id, name: 'D' } });
    expect(await prisma.asset.count({ where: { organizationId: org.id } })).toBe(3);
  });

  it.skipIf(!hasDatabase)('allows two assets with the same serial number', async () => {
    const org = await makeOrg();
    await prisma.asset.create({ data: { organizationId: org.id, name: 'A', serialNumber: 'SN-1' } });
    await prisma.asset.create({ data: { organizationId: org.id, name: 'B', serialNumber: 'SN-1' } });
    expect(
      await prisma.asset.count({ where: { organizationId: org.id, serialNumber: 'SN-1' } }),
    ).toBe(2);
  });

  it.skipIf(!hasDatabase)('scopes internalRef uniqueness to the organization', async () => {
    const orgA = await makeOrg();
    const orgB = await prisma.organization.create({
      data: { name: 'Other', slug: `${RUN}-other-${Math.random().toString(36).slice(2, 8)}` },
    });
    await prisma.asset.create({ data: { organizationId: orgA.id, name: 'A', internalRef: 'R-1' } });
    await prisma.asset.create({ data: { organizationId: orgB.id, name: 'B', internalRef: 'R-1' } });
    expect(await prisma.asset.count({ where: { internalRef: 'R-1' } })).toBe(2);
  });
});
