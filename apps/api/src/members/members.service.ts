import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { prisma, type Role } from '@matelio/database';
import { env } from '../env';
import { TenantContext } from '../tenancy/tenant.context';
import { TokensService } from '../auth/tokens.service';
import { EmailService } from '../email/email.service';
import { AuditService } from '../audit/audit.service';

export interface MemberSummary {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  createdAt: Date;
}

@Injectable()
export class MembersService {
  constructor(
    private readonly tokens: TokensService,
    private readonly email: EmailService,
    private readonly audit: AuditService,
  ) {}

  async listCurrent(): Promise<MemberSummary[]> {
    const { organizationId } = TenantContext.get();
    const members = await prisma.organizationMember.findMany({
      where: { organizationId },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });
    return members.map((member) => ({
      id: member.id,
      email: member.user.email,
      name: member.user.name,
      role: member.role,
      createdAt: member.createdAt,
    }));
  }

  async invite(rawEmail: string, role: Role): Promise<{ email: string; role: Role; invited: true }> {
    const { organizationId, role: actorRole } = TenantContext.get();
    if (role === 'OWNER' && actorRole !== 'OWNER') {
      throw new ForbiddenException('Only an owner can grant the owner role');
    }
    const email = rawEmail.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      const existingMembership = await prisma.organizationMember.findUnique({
        where: { userId_organizationId: { userId: existingUser.id, organizationId } },
      });
      if (existingMembership) {
        throw new ConflictException('This user is already a member');
      }
    }

    const { token } = await this.tokens.createInvitation(email, organizationId, role);
    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });
    await this.email.enqueueInvitation(
      email,
      `${env.API_PUBLIC_URL}/auth/verify?token=${token}`,
      organization.name,
    );
    await this.audit.log({
      organizationId,
      actorUserId: TenantContext.get().userId,
      action: 'member.invited',
      entityType: 'OrganizationMember',
      metadata: { email, role },
    });
    return { email, role, invited: true };
  }

  async changeRole(memberId: string, role: Role): Promise<void> {
    const { organizationId, role: actorRole } = TenantContext.get();
    if (role === 'OWNER' && actorRole !== 'OWNER') {
      throw new ForbiddenException('Only an owner can grant the owner role');
    }
    await prisma.$transaction(async (tx) => {
      const member = await tx.organizationMember.findFirst({
        where: { id: memberId, organizationId },
      });
      if (!member) {
        throw new NotFoundException('Member not found');
      }
      if (member.role === 'OWNER' && actorRole !== 'OWNER') {
        throw new ForbiddenException('Only an owner can change an owner membership');
      }
      if (member.role === 'OWNER' && role !== 'OWNER') {
        const owners = await tx.organizationMember.count({
          where: { organizationId, role: 'OWNER' },
        });
        if (owners <= 1) {
          throw new ConflictException('Cannot demote the last owner');
        }
      }
      await tx.organizationMember.update({ where: { id: member.id }, data: { role } });
      await this.audit.log(
        {
          organizationId,
          actorUserId: TenantContext.get().userId,
          action: 'member.role_changed',
          entityType: 'OrganizationMember',
          entityId: member.id,
          metadata: { from: member.role, to: role },
        },
        tx,
      );
    });
  }

  async remove(memberId: string): Promise<void> {
    const { organizationId, role: actorRole } = TenantContext.get();
    await prisma.$transaction(async (tx) => {
      const member = await tx.organizationMember.findFirst({
        where: { id: memberId, organizationId },
      });
      if (!member) {
        throw new NotFoundException('Member not found');
      }
      if (member.role === 'OWNER' && actorRole !== 'OWNER') {
        throw new ForbiddenException('Only an owner can remove an owner membership');
      }
      if (member.role === 'OWNER') {
        const owners = await tx.organizationMember.count({
          where: { organizationId, role: 'OWNER' },
        });
        if (owners <= 1) {
          throw new ConflictException('Cannot remove the last owner');
        }
      }
      await tx.organizationMember.delete({ where: { id: member.id } });
      await this.audit.log(
        {
          organizationId,
          actorUserId: TenantContext.get().userId,
          action: 'member.removed',
          entityType: 'OrganizationMember',
          entityId: member.id,
          metadata: { role: member.role },
        },
        tx,
      );
    });
  }
}
