import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { prisma, type User } from '@matelio/database';

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class SessionService {
  async create(userId: string): Promise<{ sessionToken: string }> {
    const sessionToken = randomBytes(32).toString('base64url');
    await prisma.session.create({
      data: {
        tokenHash: this.hash(sessionToken),
        userId,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    });
    return { sessionToken };
  }

  async resolve(sessionToken: string): Promise<User | null> {
    const session = await prisma.session.findUnique({
      where: { tokenHash: this.hash(sessionToken) },
      include: { user: true },
    });
    if (!session || session.expiresAt <= new Date()) {
      return null;
    }
    return session.user;
  }

  async revoke(sessionToken: string): Promise<void> {
    await prisma.session.deleteMany({ where: { tokenHash: this.hash(sessionToken) } });
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
