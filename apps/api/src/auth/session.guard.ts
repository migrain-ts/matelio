import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { User } from '@matelio/database';
import { SessionService } from './session.service';

export const SESSION_COOKIE = 'matelio_session';

export interface AuthedRequest extends Request {
  user: User;
  sessionToken: string;
  cookies: Record<string, string | undefined>;
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const token = request.cookies?.[SESSION_COOKIE];
    if (!token) {
      throw new UnauthorizedException();
    }
    const user = await this.sessions.resolve(token);
    if (!user) {
      throw new UnauthorizedException();
    }
    request.user = user;
    request.sessionToken = token;
    return true;
  }
}
