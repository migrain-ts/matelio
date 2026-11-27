import { afterAll, describe, expect, it } from 'vitest';
import { prisma } from './client';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('identity/tenancy/audit models', () => {
  afterAll(async () => {
    await prisma.auditLog.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.authToken.deleteMany({});
    await prisma.organizationMember.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('creates a user, an organization and a membership readable with include', async () => {
    const user = await prisma.user.create({ data: { email: 'owner@test.local', name: 'Owner' } });
    const org = await prisma.organization.create({ data: { name: 'Acme', slug: 'acme' } });
    await prisma.organizationMember.create({
      data: { userId: user.id, organizationId: org.id, role: 'OWNER' },
    });

    const found = await prisma.organization.findUniqueOrThrow({
      where: { id: org.id },
      include: { members: { include: { user: true } } },
    });
    expect(found.members).toHaveLength(1);
    expect(found.members[0]?.user.email).toBe('owner@test.local');
    expect(found.members[0]?.role).toBe('OWNER');
  });

  it.skipIf(!hasDatabase)('rejects a duplicate membership for the same user and organization', async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'owner@test.local' } });
    const org = await prisma.organization.findUniqueOrThrow({ where: { slug: 'acme' } });
    await expect(
      prisma.organizationMember.create({
        data: { userId: user.id, organizationId: org.id, role: 'VIEWER' },
      }),
    ).rejects.toThrowError(/Unique constraint/);
  });

  it.skipIf(!hasDatabase)('rejects two auth tokens with the same hash', async () => {
    const data = {
      tokenHash: 'same-hash',
      email: 'owner@test.local',
      purpose: 'MAGIC_LINK' as const,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    };
    await prisma.authToken.create({ data });
    await expect(prisma.authToken.create({ data })).rejects.toThrowError(/Unique constraint/);
  });
});
