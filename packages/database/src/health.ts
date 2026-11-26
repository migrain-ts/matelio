import { PrismaClient } from '@prisma/client';
import { prisma } from './client';

export async function checkDatabase(client: PrismaClient = prisma): Promise<boolean> {
  try {
    await client.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
