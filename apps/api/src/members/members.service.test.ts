import { afterEach, afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { prisma } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { MembersService } from './members.service';
import { AuditService } from '../audit/audit.service';
import type { TokensService } from '../auth/tokens.service';
import type { EmailService } from '../email/email.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);

describe('MembersService', () => {
  const tokens = { createInvitation: vi.fn().mockResolvedValue({ token: 'tok' }) };
  const email = { enqueueInvitation: vi.fn().mockResolvedValue(undefined) };
  const service = new MembersService(
    tokens as unknown as TokensService,
    email as unknown as EmailService,
    new AuditService(),
  );

  let orgId = '';
  let ownerId = '';

  const asOwner = <T>(fn: () => Promise<T>): Promise<T> =>
    TenantContext.run({ organizationId: orgId, role: 'OWNER', userId: ownerId }, fn);

  const asAdmin = <T>(fn: () => Promise<T>): Promise<T> =>
    TenantContext.run({ organizationId: orgId, role: 'ADMINISTRATOR', userId: 'admin-id' }, fn);

  beforeEach(async () => {
    if (!hasDatabase) return;
    vi.clearAllMocks();
    const owner = await prisma.user.create({ data: { email: 'owner@members.test' } });
    const org = await prisma.organization.create({ data: { name: 'M', slug: `m-${Date.now()}` } });
    await prisma.organizationMember.create({
      data: { userId: owner.id, organizationId: org.id, role: 'OWNER' },
    });
    orgId = org.id;
    ownerId = owner.id;
  });

  afterEach(async () => {
    if (!hasDatabase) return;
    await prisma.auditLog.deleteMany({});
    await prisma.authToken.deleteMany({});
    await prisma.organizationMember.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.user.deleteMany({});
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('invites a new email: invitation token + email enqueued', async () => {
    const result = await asOwner(() => service.invite('New@Members.test', 'EMPLOYEE'));
    expect(result).toEqual({ email: 'new@members.test', role: 'EMPLOYEE', invited: true });
    expect(tokens.createInvitation).toHaveBeenCalledWith('new@members.test', orgId, 'EMPLOYEE');
    expect(email.enqueueInvitation).toHaveBeenCalledTimes(1);
  });

  it.skipIf(!hasDatabase)('rejects inviting an existing member with 409', async () => {
    await expect(asOwner(() => service.invite('owner@members.test', 'VIEWER'))).rejects.toThrowError(
      ConflictException,
    );
  });

  it.skipIf(!hasDatabase)('rejects demoting the last owner', async () => {
    const membership = await prisma.organizationMember.findFirstOrThrow({
      where: { organizationId: orgId },
    });
    await expect(asOwner(() => service.changeRole(membership.id, 'VIEWER'))).rejects.toThrowError(
      ConflictException,
    );
  });

  it.skipIf(!hasDatabase)('rejects removing the last owner', async () => {
    const membership = await prisma.organizationMember.findFirstOrThrow({
      where: { organizationId: orgId },
    });
    await expect(asOwner(() => service.remove(membership.id))).rejects.toThrowError(
      ConflictException,
    );
  });

  it.skipIf(!hasDatabase)('forbids an ADMINISTRATOR from granting the OWNER role', async () => {
    await expect(asAdmin(() => service.invite('wannabe@members.test', 'OWNER'))).rejects.toThrowError(
      ForbiddenException,
    );
  });

  it.skipIf(!hasDatabase)('forbids an ADMINISTRATOR from promoting anyone to OWNER', async () => {
    const member = await prisma.user.create({ data: { email: 'plain@members.test' } });
    const membership = await prisma.organizationMember.create({
      data: { userId: member.id, organizationId: orgId, role: 'EMPLOYEE' },
    });
    await expect(
      asAdmin(() => service.changeRole(membership.id, 'OWNER')),
    ).rejects.toThrowError(ForbiddenException);
  });

  it.skipIf(!hasDatabase)('forbids an ADMINISTRATOR from touching an OWNER membership', async () => {
    const secondOwner = await prisma.user.create({ data: { email: 'owner2@members.test' } });
    const membership = await prisma.organizationMember.create({
      data: { userId: secondOwner.id, organizationId: orgId, role: 'OWNER' },
    });
    await expect(
      asAdmin(() => service.changeRole(membership.id, 'VIEWER')),
    ).rejects.toThrowError(ForbiddenException);
    await expect(asAdmin(() => service.remove(membership.id))).rejects.toThrowError(
      ForbiddenException,
    );
  });

  it.skipIf(!hasDatabase)('lets an OWNER grant the OWNER role', async () => {
    const result = await asOwner(() => service.invite('co-owner@members.test', 'OWNER'));
    expect(result.role).toBe('OWNER');
  });

  it.skipIf(!hasDatabase)('removes a regular member and lists current members', async () => {
    const member = await prisma.user.create({ data: { email: 'member@members.test' } });
    const membership = await prisma.organizationMember.create({
      data: { userId: member.id, organizationId: orgId, role: 'EMPLOYEE' },
    });

    const before = await asOwner(() => service.listCurrent());
    expect(before.map((m) => m.email).sort()).toEqual([
      'member@members.test',
      'owner@members.test',
    ]);

    await asOwner(() => service.remove(membership.id));
    const after = await asOwner(() => service.listCurrent());
    expect(after).toHaveLength(1);
  });
});
