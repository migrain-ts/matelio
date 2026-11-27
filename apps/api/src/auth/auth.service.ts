import { Injectable, UnauthorizedException } from '@nestjs/common';
import { prisma, type Role } from '@matelio/database';
import { env } from '../env';
import { EmailService } from '../email/email.service';
import { AuditService } from '../audit/audit.service';
import { TokensService } from './tokens.service';
import { SessionService } from './session.service';

export interface MePayload {
  id: string;
  email: string;
  name: string | null;
  memberships: { organizationId: string; organizationName: string; role: Role }[];
}

@Injectable()
export class AuthService {
  constructor(
    private readonly tokens: TokensService,
    private readonly sessions: SessionService,
    private readonly email: EmailService,
    private readonly audit: AuditService,
  ) {}

  async requestMagicLink(rawEmail: string): Promise<void> {
    const email = rawEmail.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (user) {
      const { token } = await this.tokens.createMagicLink(email);
      await this.email.enqueueMagicLink(email, this.verifyUrl(token));
      await this.audit.log({
        actorUserId: user.id,
        action: 'auth.magic_link_requested',
        entityType: 'User',
        entityId: user.id,
      });
      return;
    }
    const invitation = await prisma.authToken.findFirst({
      where: { email, purpose: 'INVITATION', consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (invitation?.organizationId && invitation.role) {
      const { token } = await this.tokens.createInvitation(
        email,
        invitation.organizationId,
        invitation.role,
      );
      await this.email.enqueueMagicLink(email, this.verifyUrl(token));
    }
  }

  async verify(token: string): Promise<{ sessionToken: string }> {
    const consumed = await this.tokens.consume(token);
    let user = await prisma.user.findUnique({ where: { email: consumed.email } });
    let acceptedInvitation = false;

    if (!user) {
      if (consumed.purpose !== 'INVITATION' || !consumed.organizationId || !consumed.role) {
        throw new UnauthorizedException('Invalid or expired token');
      }
      const organizationId = consumed.organizationId;
      const role = consumed.role;
      user = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({ data: { email: consumed.email } });
        await tx.organizationMember.create({
          data: { userId: created.id, organizationId, role },
        });
        return created;
      });
      acceptedInvitation = true;
    } else if (consumed.purpose === 'INVITATION' && consumed.organizationId && consumed.role) {
      const organizationId = consumed.organizationId;
      await prisma.organizationMember.upsert({
        where: { userId_organizationId: { userId: user.id, organizationId } },
        create: { userId: user.id, organizationId, role: consumed.role },
        update: {},
      });
      acceptedInvitation = true;
    }

    if (acceptedInvitation && consumed.organizationId) {
      await this.audit.log({
        organizationId: consumed.organizationId,
        actorUserId: user.id,
        action: 'auth.invitation_accepted',
        entityType: 'User',
        entityId: user.id,
      });
    }
    await this.audit.log({
      actorUserId: user.id,
      action: 'auth.logged_in',
      entityType: 'User',
      entityId: user.id,
    });

    return this.sessions.create(user.id);
  }

  async getMe(userId: string): Promise<MePayload> {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { memberships: { include: { organization: true } } },
    });
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      memberships: user.memberships.map((membership) => ({
        organizationId: membership.organizationId,
        organizationName: membership.organization.name,
        role: membership.role,
      })),
    };
  }

  private verifyUrl(token: string): string {
    return `${env.API_PUBLIC_URL}/auth/verify?token=${token}`;
  }
}
