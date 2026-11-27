import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { env } from '../env';
import { ZodPipe } from '../common/zod.pipe';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import { SessionGuard, SESSION_COOKIE, type AuthedRequest } from './session.guard';
import { CurrentUser } from './current-user.decorator';

const magicLinkSchema = z.object({ email: z.string().email() });

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessionService: SessionService,
  ) {}

  @Post('magic-link')
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async requestMagicLink(@Body(new ZodPipe(magicLinkSchema)) body: z.infer<typeof magicLinkSchema>) {
    await this.authService.requestMagicLink(body.email);
    return { message: 'If this email has access, a link is on its way.' };
  }

  @Get('verify')
  async verify(@Query('token') token: string | undefined, @Res() res: Response) {
    if (!token) {
      throw new UnauthorizedException('Invalid or expired token');
    }
    const { sessionToken } = await this.authService.verify(token);
    res.cookie(SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    });
    res.redirect(env.WEB_ORIGIN);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  async logout(@CurrentUser() _user: unknown, @Res({ passthrough: false }) res: Response) {
    const token = (res.req as AuthedRequest).cookies?.[SESSION_COOKIE] as string | undefined;
    if (token) {
      await this.sessionService.revoke(token);
    }
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.status(204).send();
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async me(@CurrentUser() user: { id: string }) {
    return this.authService.getMe(user.id);
  }
}
