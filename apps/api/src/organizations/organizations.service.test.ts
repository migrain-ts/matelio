import { afterEach, afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@matelio/database';
import { OrganizationsService } from './organizations.service';
import { AuditService } from '../audit/audit.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('OrganizationsService', () => {
  const service = new OrganizationsService(new AuditService());

  afterEach(async () => {
    await prisma.auditLog.deleteMany({});
    await prisma.organizationMember.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.user.deleteMany({});
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('creates the organization and the OWNER membership atomically', async () => {
    const user = await prisma.user.create({ data: { email: 'o@org.test' } });
    const created = await service.createForUser(user.id, 'Acme');

    expect(created.role).toBe('OWNER');
    expect(created.slug).toBe('acme');
    const membership = await prisma.organizationMember.findUniqueOrThrow({
      where: { userId_organizationId: { userId: user.id, organizationId: created.id } },
    });
    expect(membership.role).toBe('OWNER');
  });

  it.skipIf(!hasDatabase)('suffixes the slug on conflict', async () => {
    const user = await prisma.user.create({ data: { email: 'o@org.test' } });
    const first = await service.createForUser(user.id, 'Acme');
    const second = await service.createForUser(user.id, 'Acme');
    expect(first.slug).toBe('acme');
    expect(second.slug).toBe('acme-2');
  });

  it.skipIf(!hasDatabase)('slugifies accents and special characters', async () => {
    const user = await prisma.user.create({ data: { email: 'o@org.test' } });
    const created = await service.createForUser(user.id, 'École & Communication!');
    expect(created.slug).toBe('ecole-communication');
  });

  it.skipIf(!hasDatabase)('lists only the organizations of the user', async () => {
    const userA = await prisma.user.create({ data: { email: 'a@org.test' } });
    const userB = await prisma.user.create({ data: { email: 'b@org.test' } });
    await service.createForUser(userA.id, 'Org A');
    await service.createForUser(userB.id, 'Org B');

    const listA = await service.listForUser(userA.id);
    expect(listA).toHaveLength(1);
    expect(listA[0]?.name).toBe('Org A');
    expect(listA[0]?.role).toBe('OWNER');
  });
});
