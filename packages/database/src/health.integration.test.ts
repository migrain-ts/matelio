import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { prisma } from './client';
import { checkDatabase } from './health';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('checkDatabase', () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('returns true when postgres answers', async () => {
    expect(await checkDatabase()).toBe(true);
  });

  it('returns false instead of throwing when postgres is unreachable', async () => {
    const unreachable = new PrismaClient({
      datasourceUrl: 'postgresql://localhost:59999/nope',
    });
    expect(await checkDatabase(unreachable)).toBe(false);
    await unreachable.$disconnect();
  });
});
