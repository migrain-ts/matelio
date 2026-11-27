import { afterEach, afterAll, describe, expect, it } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { prisma } from '@matelio/database';
import { TokensService } from './tokens.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('TokensService', () => {
  const service = new TokensService();

  afterEach(async () => {
    await prisma.authToken.deleteMany({});
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('creates and consumes a magic link token', async () => {
    const { token } = await service.createMagicLink('a@b.c');
    const consumed = await service.consume(token);
    expect(consumed.email).toBe('a@b.c');
    expect(consumed.purpose).toBe('MAGIC_LINK');
    expect(consumed.organizationId).toBeNull();
    expect(consumed.role).toBeNull();
  });

  it.skipIf(!hasDatabase)('rejects a replayed token', async () => {
    const { token } = await service.createMagicLink('a@b.c');
    await service.consume(token);
    await expect(service.consume(token)).rejects.toThrowError(UnauthorizedException);
  });

  it.skipIf(!hasDatabase)('rejects an expired token', async () => {
    const { token } = await service.createMagicLink('a@b.c');
    await prisma.authToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await expect(service.consume(token)).rejects.toThrowError(UnauthorizedException);
  });

  it.skipIf(!hasDatabase)('rejects an unknown token', async () => {
    await expect(service.consume('nope')).rejects.toThrowError(UnauthorizedException);
  });

  it.skipIf(!hasDatabase)('returns organization and role for an invitation', async () => {
    const { token } = await service.createInvitation('new@b.c', 'org-1', 'EMPLOYEE');
    const consumed = await service.consume(token);
    expect(consumed.purpose).toBe('INVITATION');
    expect(consumed.organizationId).toBe('org-1');
    expect(consumed.role).toBe('EMPLOYEE');
  });

  it.skipIf(!hasDatabase)('never stores the clear token', async () => {
    const { token } = await service.createMagicLink('a@b.c');
    const stored = await prisma.authToken.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(token);
    expect(stored.tokenHash).toBe(service.hashToken(token));
  });
});
