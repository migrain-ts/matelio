import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';

const rootEnv = resolve(__dirname, '..', '..', '..', '.env');
if (existsSync(rootEnv)) {
  process.loadEnvFile(rootEnv);
}

const prisma = new PrismaClient();

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function main() {
  const email = (process.env.SEED_OWNER_EMAIL ?? 'owner@matelio.local').trim().toLowerCase();
  const orgName = process.env.SEED_ORG_NAME ?? 'Client Zero';
  const slug = slugify(orgName) || 'client-zero';

  const user = await prisma.user.upsert({
    where: { email },
    create: { email, name: 'Owner' },
    update: {},
  });
  const organization = await prisma.organization.upsert({
    where: { slug },
    create: { name: orgName, slug },
    update: {},
  });
  await prisma.organizationMember.upsert({
    where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
    create: { userId: user.id, organizationId: organization.id, role: 'OWNER' },
    update: {},
  });

  console.log(`Seeded organization "${organization.name}" (${organization.slug})`);
  console.log(`Owner: ${user.email} — sign in with a magic link, there is no public signup.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
