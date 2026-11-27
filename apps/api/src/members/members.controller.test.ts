import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { prisma } from '@matelio/database';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';
import { MembersModule } from './members.module';
import { SessionService } from '../auth/session.service';
import { TokensService } from '../auth/tokens.service';
import { EmailService } from '../email/email.service';
import { SessionGuard } from '../auth/session.guard';
import { TenantGuard } from '../tenancy/tenant.guard';
import { TenantInterceptor } from '../tenancy/tenant.interceptor';

const hasDatabase = Boolean(process.env.DATABASE_URL);
const RUN = `mc-${Date.now()}`;

describe('MembersController', () => {
  let app: INestApplication;
  let ownerSession = '';
  let employeeSession = '';
  let ownerMembershipId = '';

  beforeAll(async () => {
    if (!hasDatabase) return;
    const owner = await prisma.user.create({ data: { email: 'owner@mc.test' } });
    const employee = await prisma.user.create({ data: { email: 'employee@mc.test' } });
    const org = await prisma.organization.create({ data: { name: 'MC', slug: RUN } });
    const ownerMembership = await prisma.organizationMember.create({
      data: { userId: owner.id, organizationId: org.id, role: 'OWNER' },
    });
    await prisma.organizationMember.create({
      data: { userId: employee.id, organizationId: org.id, role: 'EMPLOYEE' },
    });
    ownerMembershipId = ownerMembership.id;
    const sessions = new SessionService();
    ownerSession = (await sessions.create(owner.id)).sessionToken;
    employeeSession = (await sessions.create(employee.id)).sessionToken;

    const moduleRef = await Test.createTestingModule({
      imports: [MembersModule],
      controllers: [],
    })
      .overrideProvider(EmailService)
      .useValue({ enqueueInvitation: async () => undefined, enqueueMagicLink: async () => undefined })
      .compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    await app.init();

    void ownerMembershipId;
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await app.close();
    await prisma.authToken.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.organizationMember.deleteMany({});
    await prisma.organization.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.$disconnect();
  });

  function orgHeader(id: string) {
    return { 'X-Matelio-Organization': id };
  }

  it.skipIf(!hasDatabase)('lets an OWNER invite and lists members', async () => {
    const orgs = await prisma.organization.findFirstOrThrow({ where: { slug: RUN } });
    const invited = await request(app.getHttpServer())
      .post('/organizations/current/members/invitations')
      .set('Cookie', `matelio_session=${ownerSession}`)
      .set(orgHeader(orgs.id))
      .send({ email: 'invited@mc.test', role: 'EMPLOYEE' });
    expect(invited.status).toBe(201);
    expect(invited.body).toEqual({ email: 'invited@mc.test', role: 'EMPLOYEE', invited: true });

    const list = await request(app.getHttpServer())
      .get('/organizations/current/members')
      .set('Cookie', `matelio_session=${ownerSession}`)
      .set(orgHeader(orgs.id));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(2);
  });

  it.skipIf(!hasDatabase)('forbids an EMPLOYEE to invite', async () => {
    const orgs = await prisma.organization.findFirstOrThrow({ where: { slug: RUN } });
    const response = await request(app.getHttpServer())
      .post('/organizations/current/members/invitations')
      .set('Cookie', `matelio_session=${employeeSession}`)
      .set(orgHeader(orgs.id))
      .send({ email: 'x@mc.test', role: 'VIEWER' });
    expect(response.status).toBe(403);
  });

  it.skipIf(!hasDatabase)('rejects demoting or removing the last owner', async () => {
    const orgs = await prisma.organization.findFirstOrThrow({ where: { slug: RUN } });
    const ownerMembership = await prisma.organizationMember.findFirstOrThrow({
      where: { organization: { slug: RUN }, role: 'OWNER' },
    });
    const patch = await request(app.getHttpServer())
      .patch(`/organizations/current/members/${ownerMembership.id}`)
      .set('Cookie', `matelio_session=${ownerSession}`)
      .set(orgHeader(orgs.id))
      .send({ role: 'VIEWER' });
    expect(patch.status).toBe(409);

    const del = await request(app.getHttpServer())
      .delete(`/organizations/current/members/${ownerMembership.id}`)
      .set('Cookie', `matelio_session=${ownerSession}`)
      .set(orgHeader(orgs.id));
    expect(del.status).toBe(409);
  });
});
