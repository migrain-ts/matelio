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
  const runUsers = await prisma.user.findMany({
    where: { email: { contains: runId } },
    select: { id: true },
  });
  const userIds = runUsers.map((user) => user.id);

  if (org) {
    await prisma.auditLog.deleteMany({ where: { organizationId: org.id } });
    await prisma.organizationMember.deleteMany({ where: { organizationId: org.id } });
  }
  if (userIds.length > 0) {
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.organizationMember.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { actorUserId: { in: userIds } } });
  }
  await prisma.authToken.deleteMany({ where: { email: { contains: runId } } });
  if (org) {
    await prisma.organization.deleteMany({ where: { id: org.id } });
  }
  if (userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
}
