import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { prisma } from '@matelio/database';
import { AppModule } from '../app.module';
import { EmailService } from '../email/email.service';
import { SessionService } from '../auth/session.service';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = Date.now();

describe('multi-tenant isolation (PRD parcours 8)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let sessionA = '';
  let sessionB = '';
  let orgAId = '';
  let orgBId = '';

  beforeAll(async () => {
    if (!hasDatabase) return;
    const userA = await prisma.user.create({ data: { email: `iso-a-${RUN}@t.test` } });
    const userB = await prisma.user.create({ data: { email: `iso-b-${RUN}@t.test` } });
    const orgA = await prisma.organization.create({ data: { name: 'Iso A', slug: `iso-a-${RUN}` } });
    const orgB = await prisma.organization.create({ data: { name: 'Iso B', slug: `iso-b-${RUN}` } });
    orgAId = orgA.id;
    orgBId = orgB.id;
    await prisma.organizationMember.create({
      data: { userId: userA.id, organizationId: orgA.id, role: 'OWNER' },
    });
    await prisma.organizationMember.create({
      data: { userId: userB.id, organizationId: orgB.id, role: 'OWNER' },
    });
    await prisma.auditLog.create({
      data: { organizationId: orgA.id, action: 'organization.created', entityType: 'Organization' },
    });
    await prisma.auditLog.create({
      data: { organizationId: orgB.id, action: 'organization.created', entityType: 'Organization' },
    });

    const sessions = new SessionService();
    sessionA = (await sessions.create(userA.id)).sessionToken;
    sessionB = (await sessions.create(userB.id)).sessionToken;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailService)
      .useValue({ enqueueMagicLink: async () => undefined, enqueueInvitation: async () => undefined })
      .compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await app.close();
    await prisma.auditLog.deleteMany({});
    await prisma.assetStatusHistory.deleteMany({});
    await prisma.asset.deleteMany({});
    await prisma.category.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.organizationMember.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('A reads its own members, B never sees them', async () => {
    const own = await request(server)
      .get('/organizations/current/members')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgAId);
    expect(own.status).toBe(200);
    expect(own.body).toHaveLength(1);
    expect(own.body[0].email).toContain('iso-a-');

    const cross = await request(server)
      .get('/organizations/current/members')
      .set('Cookie', `matelio_session=${sessionB}`)
      .set('X-Matelio-Organization', orgAId);
    expect(cross.status).toBe(404);
  });

  it.skipIf(!hasDatabase)('answers 400 without header and 404 across tenants, both directions', async () => {
    await request(server)
      .get('/organizations/current/members')
      .set('Cookie', `matelio_session=${sessionA}`)
      .expect(400);

    const aToB = await request(server)
      .get('/organizations/current/members')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgBId);
    expect(aToB.status).toBe(404);

    const bToA = await request(server)
      .get('/organizations/current/audit-logs')
      .set('Cookie', `matelio_session=${sessionB}`)
      .set('X-Matelio-Organization', orgAId);
    expect(bToA.status).toBe(404);
  });

  it.skipIf(!hasDatabase)('scopes organization lists and audit logs to the caller', async () => {
    const orgsA = await request(server)
      .get('/organizations')
      .set('Cookie', `matelio_session=${sessionA}`);
    expect(orgsA.status).toBe(200);
    expect(orgsA.body).toHaveLength(1);
    expect(orgsA.body[0].name).toBe('Iso A');

    const logsA = await request(server)
      .get('/organizations/current/audit-logs')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgAId);
    expect(logsA.status).toBe(200);
    expect(logsA.body).toHaveLength(1);
    expect(logsA.body[0].organizationId).toBe(orgAId);
  });

  it.skipIf(!hasDatabase)('rejects unauthenticated access to tenant routes', async () => {
    await request(server)
      .get('/organizations/current/members')
      .set('X-Matelio-Organization', orgAId)
      .expect(401);
  });

  it.skipIf(!hasDatabase)('isolates assets and categories across tenants', async () => {
    const category = await request(server)
      .post('/organizations/current/categories')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgAId)
      .send({ name: `Portables ${RUN}`, kind: 'PHYSICAL', fields: [] });
    expect(category.status).toBe(201);

    const asset = await request(server)
      .post('/organizations/current/assets')
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgAId)
      .send({ name: 'MacBook Iso', categoryId: category.body.id, serialNumber: `ISO-${RUN}` });
    expect(asset.status).toBe(201);

    const crossRead = await request(server)
      .get(`/organizations/current/assets/${asset.body.id}`)
      .set('Cookie', `matelio_session=${sessionB}`)
      .set('X-Matelio-Organization', orgBId);
    expect(crossRead.status).toBe(404);

    const crossList = await request(server)
      .get('/organizations/current/assets')
      .set('Cookie', `matelio_session=${sessionB}`)
      .set('X-Matelio-Organization', orgBId);
    expect(crossList.status).toBe(200);
    expect(crossList.body.total).toBe(0);

    const crossPatch = await request(server)
      .patch(`/organizations/current/assets/${asset.body.id}`)
      .set('Cookie', `matelio_session=${sessionB}`)
      .set('X-Matelio-Organization', orgBId)
      .send({ name: 'Pirate' });
    expect(crossPatch.status).toBe(404);

    const crossCategories = await request(server)
      .get('/organizations/current/categories')
      .set('Cookie', `matelio_session=${sessionB}`)
      .set('X-Matelio-Organization', orgBId);
    expect(crossCategories.status).toBe(200);
    expect(crossCategories.body).toHaveLength(0);

    const ownList = await request(server)
      .get(`/organizations/current/assets?q=ISO-${RUN}`)
      .set('Cookie', `matelio_session=${sessionA}`)
      .set('X-Matelio-Organization', orgAId);
    expect(ownList.body.total).toBe(1);
  });
});
