import crypto from 'node:crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.PAYMENT_WEBHOOK_SECRET = 'test-webhook-secret';
process.env.NODE_ENV = 'test';

const processedEvents = new Set<string>();
const subs = new Map<string, { planCode: string; status: string; currentPeriodEnd: Date | null; gracePeriodEnd: Date | null; cancelAtPeriodEnd: boolean }>();

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        email: 'fan@example.com',
        name: 'Test Fan',
        role: 'FAN',
      })),
    },
    userSubscription: {
      findUnique: vi.fn(async ({ where }: { where: { userId: string } }) => subs.get(where.userId) ?? null),
      upsert: vi.fn(async ({ where, create, update }: { where: { userId: string }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const val = { ...(subs.get(where.userId) ?? create), ...update } as {
          planCode: string;
          status: string;
          currentPeriodEnd: Date | null;
          gracePeriodEnd: Date | null;
          cancelAtPeriodEnd: boolean;
        };
        subs.set(where.userId, val);
        return val;
      }),
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    paymentWebhookEvent: {
      findUnique: vi.fn(async ({ where }: { where: { eventId: string } }) =>
        processedEvents.has(where.eventId) ? { eventId: where.eventId, processed: true } : null,
      ),
      upsert: vi.fn(async ({ where }: { where: { eventId: string } }) => {
        processedEvents.add(where.eventId);
        return { eventId: where.eventId, processed: true };
      }),
    },
    paymentTransaction: {
      create: vi.fn(async (args: { data: unknown }) => args.data),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const { prisma } = await import('../src/db/prisma.js');
      return fn(prisma);
    }),
  },
}));

const { createApp } = await import('../src/app.js');
const { signAuthToken } = await import('../src/middleware/auth.js');
const { resolveEffectivePlan, verifyWebhookSignature } = await import('../src/services/entitlements.js');

const app = createApp();
const fanId = '11111111-1111-4111-8111-111111111111';
const fanToken = signAuthToken(fanId, 'FAN');

function signBody(body: object) {
  return crypto.createHmac('sha256', 'test-webhook-secret').update(JSON.stringify(body)).digest('hex');
}

describe('Phase Six: Subscriptions & Entitlements', () => {
  beforeEach(() => {
    subs.clear();
    processedEvents.clear();
  });

  it('resolves FREE, active PRO, and expired PRO plans accurately', () => {
    expect(resolveEffectivePlan(null).planCode).toBe('FREE');

    const activePro = resolveEffectivePlan({
      planCode: 'PRO_MONTHLY',
      status: 'ACTIVE',
      currentPeriodEnd: new Date(Date.now() + 86_400_000),
      gracePeriodEnd: null,
      cancelAtPeriodEnd: false,
    });
    expect(activePro.planCode).toBe('PRO_MONTHLY');
    expect(activePro.entitlements).toContain('ai_match_analysis');

    const expiredPro = resolveEffectivePlan({
      planCode: 'PRO_MONTHLY',
      status: 'ACTIVE',
      currentPeriodEnd: new Date(Date.now() - 86_400_000),
      gracePeriodEnd: null,
      cancelAtPeriodEnd: false,
    });
    expect(expiredPro.planCode).toBe('FREE');
    expect(expiredPro.status).toBe('EXPIRED');
  });

  it('verifies HMAC-SHA256 webhook signatures', () => {
    const body = '{"ok":true}';
    const valid = crypto.createHmac('sha256', 'secret').update(body).digest('hex');
    expect(verifyWebhookSignature(body, valid, 'secret')).toBe(true);
    expect(verifyWebhookSignature(body, 'bad-sig', 'secret')).toBe(false);
  });

  it('enforces PRO entitlement server-side (403 for FREE, 200 after signed webhook activation)', async () => {
    const denied = await request(app)
      .get('/api/subscriptions/pro-check')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('PRO_REQUIRED');

    const eventBody = {
      eventId: 'evt_test_1',
      eventType: 'subscription.activated',
      userId: fanId,
      planCode: 'PRO_MONTHLY',
    };

    const badSig = await request(app)
      .post('/api/subscriptions/webhook')
      .set('x-webhook-signature', 'wrong')
      .send(eventBody);
    expect(badSig.status).toBe(401);

    const ok = await request(app)
      .post('/api/subscriptions/webhook')
      .set('x-webhook-signature', signBody(eventBody))
      .send(eventBody);
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('processed');

    // Idempotent duplicate event
    const dup = await request(app)
      .post('/api/subscriptions/webhook')
      .set('x-webhook-signature', signBody(eventBody))
      .send(eventBody);
    expect(dup.status).toBe(200);
    expect(dup.body.status).toBe('duplicate_ignored');

    const allowed = await request(app)
      .get('/api/subscriptions/pro-check')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.ok).toBe(true);
  });

  it('GET /api/subscriptions/plans returns public catalog with livePaymentsEnabled=false', async () => {
    const res = await request(app).get('/api/subscriptions/plans');
    expect(res.status).toBe(200);
    expect(res.body.livePaymentsEnabled).toBe(false);
    expect(res.body.plans).toHaveLength(3);
  });
});
