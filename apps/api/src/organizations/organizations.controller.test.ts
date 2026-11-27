import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';
import { SessionService } from '../auth/session.service';
import { SessionGuard } from '../auth/session.guard';

describe('OrganizationsController', () => {
  let app: INestApplication;
  const organizationsService = { createForUser: vi.fn(), listForUser: vi.fn() };
  const sessionService = { resolve: vi.fn() };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [OrganizationsController],
      providers: [
        { provide: OrganizationsService, useValue: organizationsService },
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

  it('creates an organization and answers 201', async () => {
    sessionService.resolve.mockResolvedValue({ id: 'u1', email: 'a@b.co' });
    organizationsService.createForUser.mockResolvedValue({
      id: 'o1',
      name: 'Acme',
      slug: 'acme',
      role: 'OWNER',
    });
    const response = await request(app.getHttpServer())
      .post('/organizations')
      .set('Cookie', 'matelio_session=tok')
      .send({ name: 'Acme' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: 'o1', name: 'Acme', slug: 'acme', role: 'OWNER' });
  });

  it('rejects an empty name with 400', async () => {
    sessionService.resolve.mockResolvedValue({ id: 'u1', email: 'a@b.co' });
    const response = await request(app.getHttpServer())
      .post('/organizations')
      .set('Cookie', 'matelio_session=tok')
      .send({});
    expect(response.status).toBe(400);
  });

  it('answers 401 without a session', async () => {
    const response = await request(app.getHttpServer()).post('/organizations').send({ name: 'X' });
    expect(response.status).toBe(401);
  });

  it('lists the organizations of the current user', async () => {
    sessionService.resolve.mockResolvedValue({ id: 'u1', email: 'a@b.co' });
    organizationsService.listForUser.mockResolvedValue([
      { id: 'o1', name: 'Acme', slug: 'acme', role: 'OWNER' },
    ]);
    const response = await request(app.getHttpServer())
      .get('/organizations')
      .set('Cookie', 'matelio_session=tok');
    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
  });
});
