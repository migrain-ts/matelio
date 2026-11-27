import { createHash, randomBytes } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { prisma, type Role, type TokenPurpose } from '@matelio/database';

const TOKEN_TTL_MS = 15 * 60 * 1000;

export interface ConsumedToken {
  email: string;
  purpose: TokenPurpose;
  organizationId: string | null;
  role: Role | null;
}

@Injectable()
export class TokensService {
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async createMagicLink(email: string): Promise<{ token: string }> {
    return this.create(email, 'MAGIC_LINK', null, null);
  }

  async createInvitation(email: string, organizationId: string, role: Role): Promise<{ token: string }> {
    return this.create(email, 'INVITATION', organizationId, role);
  }

  async consume(token: string): Promise<ConsumedToken> {
    const tokenHash = this.hashToken(token);
    const now = new Date();
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.authToken.updateMany({
        where: { tokenHash, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (claimed.count === 0) {
        throw new UnauthorizedException('Invalid or expired token');
      }
      const record = await tx.authToken.findUniqueOrThrow({ where: { tokenHash } });
      return {
        email: record.email,
        purpose: record.purpose,
        organizationId: record.organizationId,
        role: record.role,
      };
    });
  }

  private async create(
    email: string,
    purpose: TokenPurpose,
    organizationId: string | null,
    role: Role | null,
  ): Promise<{ token: string }> {
    const token = randomBytes(32).toString('base64url');
    await prisma.authToken.create({
      data: {
        tokenHash: this.hashToken(token),
        email,
        purpose,
        organizationId,
        role,
        expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
      },
    });
    return { token };
  }
}
