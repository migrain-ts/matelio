import { afterEach, afterAll, describe, expect, it } from 'vitest';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from './audit.service';
import { OrganizationsService } from '../organizations/organizations.service';
import { MembersService } from '../members/members.service';
import { TokensService } from '../auth/tokens.service';
import type { EmailService } from '../email/email.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('AuditService', () => {
  const audit = new AuditService();

  afterEach(async () => {
    await prisma.auditLog.deleteMany({});
    await prisma.authToken.deleteMany({});
    await prisma.organizationMember.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.user.deleteMany({});
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('appends a readable audit row', async () => {
    await audit.log({
      organizationId: 'org-1',
      actorUserId: 'user-1',
      action: 'organization.created',
      entityType: 'Organization',
      entityId: 'org-1',
      metadata: { name: 'Acme' },
    });
    const rows = await prisma.auditLog.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.action).toBe('organization.created');
  });

  it.skipIf(!hasDatabase)('rejects sensitive metadata keys and inserts nothing', async () => {
    await expect(
      audit.log({
        organizationId: 'org-1',
        action: 'auth.logged_in',
        entityType: 'User',
        metadata: { token: 'abc' },
      }),
    ).rejects.toThrowError(/not allowed/);
    await expect(
      audit.log({
        organizationId: 'org-1',
        action: 'auth.logged_in',
        entityType: 'User',
        metadata: { nested: { password: 'x' } },
      }),
    ).rejects.toThrowError(/not allowed/);
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it.skipIf(!hasDatabase)('is written by organization creation and member invitation', async () => {
    const organizations = new OrganizationsService(audit);
    const members = new MembersService(
      new TokensService(),
      { enqueueInvitation: async () => undefined } as unknown as EmailService,
      audit,
    );

    const user = await prisma.user.create({ data: { email: 'audit@t.test' } });
    const org = await organizations.createForUser(user.id, 'Audit Org');

    await TenantContext.run({ organizationId: org.id, role: 'OWNER', userId: user.id }, () =>
      members.invite('invitee@t.test', 'VIEWER'),
    );

    const actions = (await prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } })).map(
      (row) => row.action,
    );
    expect(actions).toContain('organization.created');
    expect(actions).toContain('member.invited');
  });

  it.skipIf(!hasDatabase)('lists the latest entries of the current organization only', async () => {
    await audit.log({ organizationId: 'org-a', action: 'organization.created', entityType: 'Organization' });
    await audit.log({ organizationId: 'org-b', action: 'organization.created', entityType: 'Organization' });

    const rows = await TenantContext.run(
      { organizationId: 'org-a', role: 'OWNER', userId: 'u' },
      () => audit.listCurrent(50),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.organizationId).toBe('org-a');
  });
});
