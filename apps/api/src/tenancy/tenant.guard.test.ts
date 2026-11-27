import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { prisma } from '@matelio/database';
import { SessionService } from '../auth/session.service';
import { SessionGuard } from '../auth/session.guard';
import { TenantContext } from './tenant.context';
import { TenantGuard } from './tenant.guard';
import { TenantInterceptor } from './tenant.interceptor';
import { UseTenant } from './use-tenant.decorator';

const hasDatabase = Boolean(process.env.DATABASE_URL);

@Controller('witness')
class WitnessController {
  @Get()
  @UseTenant()
  get() {
    const tenant = TenantContext.get();
    return { organizationId: tenant.organizationId, role: tenant.role };
  }
}

describe('TenantGuard', () => {
  let app: INestApplication;
  let sessionA = '';
  let orgAId = '';
  let orgBId = '';

  beforeAll(async () => {
    if (!hasDatabase) return;
    const userA = await prisma.user.create({ data: { email: 'a@tenant.test' } });
    const userB = await prisma.user.create({ data: { email: 'b@tenant.test' } });
    const orgA = await prisma.organization.create({ data: { name: 'Org A', slug: 'org-a-tenant' } });
    const orgB = await prisma.organization.create({ data: { name: 'Org B', slug: 'org-b-tenant' } });
    orgAId = orgA.id;
    orgBId = orgB.id;
    await prisma.organizationMember.create({
      data: { userId: userA.id, organizationId: orgA.id, role: 'OWNER' },
    });
    await prisma.organizationMember.create({
      data: { userId: userB.id, organizationId: orgB.id, role: 'VIEWER' },
    });
    const sessions = new SessionService();
    sessionA = (await sessions.create(userA.id)).sessionToken;

    const moduleRef = await Test.createTestingModule({
      controllers: [WitnessController],
      providers: [SessionService, SessionGuard, TenantGuard, TenantInterceptor],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await app.close();
    await prisma.session.deleteMany({});
    await prisma.organizationMember.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('answers 400 without the organization header', async () => {
    await request(app.getHttpServer())
      .get('/witness')
      .set('Cookie', `matelio_session=${sessionA}`)
      .expect(400);
  });

  it.skipIf(!hasDatabase)('answers 404 when the user is not a member of the organization', async () => {
    await request(app.getHttpServer())
      .get('/witness')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgBId)
      .expect(404);
  });

  it.skipIf(!hasDatabase)('answers 404 for an unknown organization', async () => {
    await request(app.getHttpServer())
      .get('/witness')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', 'does-not-exist')
      .expect(404);
  });

  it.skipIf(!hasDatabase)('exposes the tenant context to the handler for a member', async () => {
    const response = await request(app.getHttpServer())
      .get('/witness')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgAId)
      .expect(200);
    expect(response.body).toEqual({ organizationId: orgAId, role: 'OWNER' });
  });
});
