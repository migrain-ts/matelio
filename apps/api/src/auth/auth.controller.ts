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
const verifySchema = z.object({ token: z.string().min(1) });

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
  verifyLanding(@Query('token') token: string | undefined, @Res() res: Response) {
    if (!token) {
      throw new UnauthorizedException('Invalid or expired token');
    }
    res.redirect(`${env.WEB_ORIGIN}/auth/confirm?token=${encodeURIComponent(token)}`);
  }

  @Post('verify')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async verify(
    @Body(new ZodPipe(verifySchema)) body: z.infer<typeof verifySchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { sessionToken } = await this.authService.verify(body.token);
    res.cookie(SESSION_COOKIE, sessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: '/',
    });
    return { ok: true };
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
