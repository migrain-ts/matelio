import { prisma } from '@matelio/database';

export interface SeededOwner {
  email: string;
  orgId: string;
  orgName: string;
}

export async function seedOwner(runId: string): Promise<SeededOwner> {
  const email = `owner-${runId}@e2e.test`;
  const orgName = `E2E Org ${runId}`;
  const user = await prisma.user.create({ data: { email, name: 'E2E Owner' } });
  const org = await prisma.organization.create({ data: { name: orgName, slug: `e2e-${runId}` } });
  await prisma.organizationMember.create({
    data: { userId: user.id, organizationId: org.id, role: 'OWNER' },
  });
  return { email, orgId: org.id, orgName };
}

export async function cleanupRun(runId: string): Promise<void> {
  const org = await prisma.organization.findUnique({ where: { slug: `e2e-${runId}` } });
  await prisma.auditLog.deleteMany(
    org ? { where: { OR: [{ organizationId: org.id }, { organizationId: null }] } } : {},
  );
  await prisma.session.deleteMany({});
  await prisma.authToken.deleteMany({ where: { email: { contains: runId } } });
  await prisma.organizationMember.deleteMany({});
  await prisma.organization.deleteMany({ where: { slug: `e2e-${runId}` } });
  await prisma.user.deleteMany({ where: { email: { contains: runId } } });
  await prisma.$disconnect();
}
