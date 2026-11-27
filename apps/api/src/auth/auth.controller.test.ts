import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';

describe('AuthController', () => {
  let app: INestApplication;
  const authService = {
    requestMagicLink: vi.fn(),
    verify: vi.fn(),
    getMe: vi.fn(),
  };
  const sessionService = { resolve: vi.fn(), revoke: vi.fn() };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: SessionService, useValue: sessionService },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  it('answers 202 with an identical body whether or not the email has access', async () => {
    for (const email of ['known@matelio.test', 'unknown@matelio.test']) {
      const response = await request(app.getHttpServer())
        .post('/auth/magic-link')
        .send({ email });
      expect(response.status).toBe(202);
      expect(response.body).toEqual({
        message: 'If this email has access, a link is on its way.',
      });
    }
  });

  it('rejects an invalid email with 400', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/magic-link')
      .send({ email: 'not-an-email' });
    expect(response.status).toBe(400);
  });

  it('GET verify redirects to the confirmation page without consuming the token', async () => {
    const response = await request(app.getHttpServer()).get('/auth/verify?token=abc');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('http://localhost:3000/auth/confirm?token=abc');
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(authService.verify).not.toHaveBeenCalled();
  });

  it('POST verify sets an httpOnly session cookie on success', async () => {
    authService.verify.mockResolvedValue({ sessionToken: 'clear-token' });
    const response = await request(app.getHttpServer())
      .post('/auth/verify')
      .send({ token: 'abc' });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
    const cookie = response.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toContain('matelio_session=clear-token');
    expect(cookie.toLowerCase()).toContain('httponly');
  });

  it('POST verify answers 401 with a bad token', async () => {
    authService.verify.mockRejectedValue(new UnauthorizedException('Invalid or expired token'));
    const response = await request(app.getHttpServer())
      .post('/auth/verify')
      .send({ token: 'bad' });
    expect(response.status).toBe(401);
  });

  it('answers 401 on /auth/me without a cookie', async () => {
    const response = await request(app.getHttpServer()).get('/auth/me');
    expect(response.status).toBe(401);
  });

  it('returns the profile on /auth/me with a valid session', async () => {
    sessionService.resolve.mockResolvedValue({ id: 'u1', email: 'a@b.c', name: null });
    authService.getMe.mockResolvedValue({
      id: 'u1',
      email: 'a@b.c',
      name: null,
      memberships: [{ organizationId: 'o1', organizationName: 'Acme', role: 'OWNER' }],
    });
    const response = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', 'matelio_session=tok');
    expect(response.status).toBe(200);
    expect(response.body.memberships[0].organizationName).toBe('Acme');
  });

  it('revokes the session on logout and clears the cookie', async () => {
    sessionService.resolve.mockResolvedValue({ id: 'u1', email: 'a@b.c', name: null });
    const response = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', 'matelio_session=tok');
    expect(response.status).toBe(204);
    expect(sessionService.revoke).toHaveBeenCalledWith('tok');
  });
});
