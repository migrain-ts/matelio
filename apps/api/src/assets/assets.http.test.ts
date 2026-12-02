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

describe('assets http contract (PATCH null clears fields)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let session = '';
  let orgId = '';
  let assetId = '';
  let userId = '';

  beforeAll(async () => {
    if (!hasDatabase) return;
    const user = await prisma.user.create({ data: { email: `patch-${RUN}@t.test` } });
    userId = user.id;
    const org = await prisma.organization.create({ data: { name: 'Patch Org', slug: `patch-${RUN}` } });
    orgId = org.id;
    await prisma.organizationMember.create({
      data: { userId: user.id, organizationId: org.id, role: 'OWNER' },
    });
    session = (await new SessionService().create(user.id)).sessionToken;
    const asset = await prisma.asset.create({
      data: {
        organizationId: org.id,
        name: 'MacBook',
        serialNumber: 'SN-001',
        brand: 'Apple',
      },
    });
    assetId = asset.id;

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
    // Nettoyage scopé : ne jamais effacer les données d'autres orgs (seed de dev inclus).
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.assetStatusHistory.deleteMany({ where: { assetId: assetId } });
    await prisma.asset.deleteMany({ where: { id: assetId } });
    await prisma.session.deleteMany({ where: { userId } });
    await prisma.organizationMember.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await prisma.authToken.deleteMany({ where: { email: `patch-${RUN}@t.test` } });
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it.skipIf(!hasDatabase)('PATCH with null clears an optional field', async () => {
    const response = await request(server)
      .patch(`/organizations/current/assets/${assetId}`)
      .set('Cookie', `matelio_session=${session}`)
      .set('X-Matelio-Organization', orgId)
      .send({ serialNumber: null, brand: null });
    expect(response.status).toBe(200);
    expect(response.body.serialNumber).toBeNull();
    expect(response.body.brand).toBeNull();
  });

  it.skipIf(!hasDatabase)('rejects a bare year as a purchase date', async () => {
    const response = await request(server)
      .patch(`/organizations/current/assets/${assetId}`)
      .set('Cookie', `matelio_session=${session}`)
      .set('X-Matelio-Organization', orgId)
      .send({ purchaseDate: '2024' });
    expect(response.status).toBe(400);
  });
});
