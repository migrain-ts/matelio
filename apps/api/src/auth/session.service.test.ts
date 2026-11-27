import { afterEach, afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@matelio/database';
import { SessionService } from './session.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('SessionService', () => {
  const service = new SessionService();

  afterEach(async () => {
    await prisma.session.deleteMany({});
    await prisma.user.deleteMany({});
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  async function makeUser() {
    return prisma.user.create({ data: { email: 's@b.c' } });
  }

  it.skipIf(!hasDatabase)('creates a session and resolves it to the user', async () => {
    const user = await makeUser();
    const { sessionToken } = await service.create(user.id);
    const resolved = await service.resolve(sessionToken);
    expect(resolved?.id).toBe(user.id);
  });

  it.skipIf(!hasDatabase)('returns null after revocation', async () => {
    const user = await makeUser();
    const { sessionToken } = await service.create(user.id);
    await service.revoke(sessionToken);
    expect(await service.resolve(sessionToken)).toBeNull();
  });

  it.skipIf(!hasDatabase)('returns null for an expired session', async () => {
    const user = await makeUser();
    const { sessionToken } = await service.create(user.id);
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await service.resolve(sessionToken)).toBeNull();
  });

  it.skipIf(!hasDatabase)('never stores the clear session token', async () => {
    const user = await makeUser();
    const { sessionToken } = await service.create(user.id);
    const stored = await prisma.session.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(sessionToken);
  });
});
