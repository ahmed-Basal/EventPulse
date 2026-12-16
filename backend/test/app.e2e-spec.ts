import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('EventPulse SaaS API (E2E)', () => {
  let app: INestApplication;
  let adminToken: string;
  let organizerToken: string;
  let moderatorToken: string;
  let memberToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    // Acquire demo role tokens for full RBAC verification
    const [adminRes, orgRes, modRes, memRes] = await Promise.all([
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'admin' }),
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'organizer' }),
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'moderator' }),
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'member' }),
    ]);

    adminToken = adminRes.body.accessToken;
    organizerToken = orgRes.body.accessToken;
    moderatorToken = modRes.body.accessToken;
    memberToken = memRes.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns ok', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body.status).toBe('ok');
  });

  it('enforces RBAC: Member cannot access Admin Command Center or create events', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        organizationId: 'org_cloud_guild',
        title: 'Unauthorized Event',
        description: 'Should be rejected by RBAC roles guard.',
        category: 'backend',
        date: new Date(Date.now() + 86400_000).toISOString(),
        city: 'London',
        venue: 'Test Venue',
        priceCents: 0,
        maxCapacity: 20,
      })
      .expect(403);
  });

  it('registers a new user, logs welcome email, and verifies email', async () => {
    const suffix = Date.now();
    const email = `qa_${suffix}@eventpulse.app`;
    const reg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,
        username: `qa_user_${suffix}`,
        displayName: 'QA Engineer',
        password: 'Password123!',
      })
      .expect(201);

    expect(reg.body.user.email).toBe(email);
    expect(reg.body.accessToken).toBeTruthy();

    // Confirm welcome email was captured in Email Inspector
    const emailsRes = await request(app.getHttpServer())
      .get(`/api/v1/admin/emails?q=${encodeURIComponent(email)}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(emailsRes.body.length).toBeGreaterThanOrEqual(1);
    expect(emailsRes.body[0].template).toBe('welcome-verification');
  });

  it('runs complete Multi-Tenant SaaS flow: create workspace -> upgrade plan -> create paid event -> Stripe/Sandbox checkout -> QR Check-In -> Refund -> Email logs', async () => {
    // 1. Create workspace
    const orgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ name: `E2E Guild ${Date.now()}`, description: 'Automated E2E SaaS workspace' })
      .expect(201);

    const orgId = orgRes.body.id;
    expect(orgRes.body.plan).toBe('FREE');

    // 2. Upgrade workspace to PRO via Stripe/Sandbox billing
    const upgradeRes = await request(app.getHttpServer())
      .post(`/api/v1/payments/workspaces/${orgId}/subscribe`)
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ plan: 'PRO' })
      .expect(201);

    expect(upgradeRes.body.organization.plan).toBe('PRO');
    expect(upgradeRes.body.organization.maxEventsPerMonth).toBe(25);

    // 3. Create paid event inside upgraded workspace
    const evRes = await request(app.getHttpServer())
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({
        organizationId: orgId,
        title: `Stripe Checkout E2E Summit ${Date.now()}`,
        description: 'End-to-end automated verification of paid ticketing, QR check-in, email receipts, and refunds.',
        category: 'backend',
        date: new Date(Date.now() + 5 * 86400_000).toISOString(),
        city: 'Berlin',
        venue: 'E2E Convention Hall',
        priceCents: 4500,
        currency: 'usd',
        maxCapacity: 20,
      })
      .expect(201);

    const eventId = evRes.body.id;

    // 4. Member starts checkout with idempotency key
    const idemKey = `e2e_idem_${Date.now()}`;
    const chk1 = await request(app.getHttpServer())
      .post('/api/v1/payments/checkout')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ eventId, quantity: 1, idempotencyKey: idemKey })
      .expect(201);

    // Replay same idempotency key -> returns identical orderId
    const chk2 = await request(app.getHttpServer())
      .post('/api/v1/payments/checkout')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ eventId, quantity: 1, idempotencyKey: idemKey })
      .expect(201);

    expect(chk2.body.orderId).toBe(chk1.body.orderId);

    // 5. Complete Sandbox payment -> generates QR checkInCode + sends confirmation email
    const paidRes = await request(app.getHttpServer())
      .post(`/api/v1/payments/orders/${chk1.body.orderId}/sandbox-complete`)
      .set('Authorization', `Bearer ${memberToken}`)
      .expect(201);

    expect(paidRes.body.status).toBe('PAID');
    expect(paidRes.body.checkInCode).toMatch(/^EP-/);

    // 6. Organizer verifies QR Check-In at door
    const checkInRes = await request(app.getHttpServer())
      .post('/api/v1/payments/checkin')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ checkInCode: paidRes.body.checkInCode })
      .expect(201);

    expect(checkInRes.body.checkedIn).toBe(true);

    // Duplicate check-in must return 409 Conflict
    await request(app.getHttpServer())
      .post('/api/v1/payments/checkin')
      .set('Authorization', `Bearer ${organizerToken}`)
      .send({ checkInCode: paidRes.body.checkInCode })
      .expect(409);

    // 7. Admin issues refund -> marks order REFUNDED + sends refund email
    const refundRes = await request(app.getHttpServer())
      .post(`/api/v1/payments/orders/${chk1.body.orderId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);

    expect(refundRes.body.status).toBe('REFUNDED');

    // 8. Moderator posts & pins comment
    const commentRes = await request(app.getHttpServer())
      .post(`/api/v1/events/${eventId}/comments`)
      .set('Authorization', `Bearer ${moderatorToken}`)
      .send({ body: 'Welcome to the live Q&A thread!' })
      .expect(201);

    const pinned = await request(app.getHttpServer())
      .patch(`/api/v1/comments/${commentRes.body.id}/pin`)
      .set('Authorization', `Bearer ${moderatorToken}`)
      .expect(200);

    expect(pinned.body.isPinned).toBe(true);

    // Cleanup E2E event
    await request(app.getHttpServer())
      .delete(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });

  it('enforces granular 8-role RBAC boundaries across Finance, Support, Check-In Staff, and Speaker', async () => {
    const [finRes, supRes, chkRes, spkRes] = await Promise.all([
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'finance' }).expect(200),
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'support' }).expect(200),
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'checkin' }).expect(200),
      request(app.getHttpServer()).post('/api/v1/auth/demo').send({ role: 'speaker' }).expect(200),
    ]);

    const financeToken = finRes.body.accessToken;
    const supportToken = supRes.body.accessToken;
    const checkinToken = chkRes.body.accessToken;
    const speakerToken = spkRes.body.accessToken;

    // Finance Manager: allowed dashboard & CSV export, blocked from RBAC management & Email Inspector
    await request(app.getHttpServer())
      .get('/api/v1/admin/finance/export')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/admin/emails')
      .set('Authorization', `Bearer ${financeToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .patch('/api/v1/admin/users/usr_member/roles')
      .set('Authorization', `Bearer ${financeToken}`)
      .send({ roles: ['ADMIN'] })
      .expect(403);

    // Support Agent: allowed Email Inspector, blocked from CSV Finance Export & RBAC management
    await request(app.getHttpServer())
      .get('/api/v1/admin/emails')
      .set('Authorization', `Bearer ${supportToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/admin/finance/export')
      .set('Authorization', `Bearer ${supportToken}`)
      .expect(403);

    // Check-In Staff: allowed Check-In Console roster, blocked from Finance/Admin dashboard
    const roster = await request(app.getHttpServer())
      .get('/api/v1/payments/checkin/recent')
      .set('Authorization', `Bearer ${checkinToken}`)
      .expect(200);
    expect(roster.body.stats).toBeDefined();
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${checkinToken}`)
      .expect(403);

    // Speaker: allowed to post & pin Q&A answer, blocked from Admin dashboard
    const spkComment = await request(app.getHttpServer())
      .post('/api/v1/events/evt_distributed_sf/comments')
      .set('Authorization', `Bearer ${speakerToken}`)
      .send({ body: 'Official speaker slide deck will be uploaded right after the keynote!' })
      .expect(201);
    const pinned = await request(app.getHttpServer())
      .patch(`/api/v1/comments/${spkComment.body.id}/pin`)
      .set('Authorization', `Bearer ${speakerToken}`)
      .expect(200);
    expect(pinned.body.isPinned).toBe(true);
    await request(app.getHttpServer())
      .delete(`/api/v1/comments/${spkComment.body.id}`)
      .set('Authorization', `Bearer ${speakerToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${speakerToken}`)
      .expect(403);
  });

  it('triggers Admin test email and reads it from Email Inspector & Audit Trail', async () => {
    const to = `verify_${Date.now()}@eventpulse.app`;
    const sendRes = await request(app.getHttpServer())
      .post('/api/v1/admin/emails/test')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ to })
      .expect(201);

    expect(sendRes.body.to).toBe(to);
    expect(sendRes.body.html).toContain('Email delivery pipeline verified');

    const auditRes = await request(app.getHttpServer())
      .get('/api/v1/admin/audit-logs?q=ADMIN_TEST_EMAIL_SENT')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(auditRes.body.length).toBeGreaterThanOrEqual(1);
  });
});
