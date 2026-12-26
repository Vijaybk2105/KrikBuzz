import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { signAuthToken } from '../src/middleware/auth.js';

const mockUser = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'admin@krikbuzz.test',
  name: 'Admin User',
  role: 'ADMIN' as const,
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

const mockFan = {
  id: '00000000-0000-0000-0000-000000000002',
  email: 'fan@krikbuzz.test',
  name: 'Fan User',
  role: 'FAN' as const,
  createdAt: new Date('2026-01-02T00:00:00Z'),
};

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(where.id === mockUser.id ? mockUser : where.id === mockFan.id ? mockFan : null),
      ),
      findMany: vi.fn(() =>
        Promise.resolve([
          { id: mockUser.id, email: mockUser.email, name: mockUser.name, role: mockUser.role, createdAt: mockUser.createdAt },
          { id: mockFan.id, email: mockFan.email, name: mockFan.name, role: mockFan.role, createdAt: mockFan.createdAt },
        ]),
      ),
      count: vi.fn(() => Promise.resolve(2)),
    },
    match: {
      findMany: vi.fn(() =>
        Promise.resolve([
          { id: 'demo', title: 'RCB vs CSK', status: 'LIVE', lastSeq: 120n, isDemo: true },
          { id: 'demo-2', title: 'MI vs KKR', status: 'LIVE', lastSeq: 80n, isDemo: true },
        ]),
      ),
    },
    delivery: { count: vi.fn(() => Promise.resolve(200)) },
    chatMessage: { count: vi.fn(() => Promise.resolve(15)) },
    prediction: { count: vi.fn(() => Promise.resolve(8)) },
    postMatchPresentation: {
      count: vi.fn(() => Promise.resolve(1)),
      findMany: vi.fn(() => Promise.resolve([])),
    },
    userSubscription: { count: vi.fn(() => Promise.resolve(0)) },
    adminAuditLog: {
      findMany: vi.fn(() => Promise.resolve([])),
      create: vi.fn(() => Promise.resolve({ id: 'audit-1' })),
    },
    systemSetting: {
      findMany: vi.fn(() => Promise.resolve([])),
      upsert: vi.fn(({ create }: { create: unknown }) => Promise.resolve(create)),
    },
    $queryRaw: vi.fn(() => Promise.resolve([{ '?column?': 1 }])),
  },
}));

vi.mock('../src/services/simulator.js', () => ({
  simulator: {
    getAllStatuses: vi.fn(() => ({
      demo: { running: true, degraded: false, lastSeq: 120, lastBallAt: '2026-01-01T00:00:00Z' },
      'demo-2': { running: true, degraded: false, lastSeq: 80, lastBallAt: '2026-01-01T00:00:00Z' },
    })),
    getStatus: vi.fn(() => ({ running: true, degraded: false, lastSeq: 120, lastBallAt: '2026-01-01T00:00:00Z' })),
    stop: vi.fn(() => Promise.resolve()),
    get: vi.fn(() => ({
      start: vi.fn(() => Promise.resolve()),
      stop: vi.fn(() => Promise.resolve()),
      reset: vi.fn(() => Promise.resolve()),
      getStatus: vi.fn(() => ({ running: false, degraded: false, lastSeq: 120, lastBallAt: null })),
    })),
  },
}));

import { createApp } from '../src/app.js';

describe('Admin API RBAC & endpoints', () => {
  const app = createApp();
  const adminToken = signAuthToken(mockUser.id, 'ADMIN');
  const fanToken = signAuthToken(mockFan.id, 'FAN');

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/admin/overview');
    expect(res.status).toBe(401);
  });

  it('rejects FAN users with 403', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(res.status).toBe(403);
  });

  it('returns real KPIs and health on GET /api/admin/overview', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.kpis.matchesCount).toBe(2);
    expect(res.body.kpis.totalDeliveries).toBe(200);
    expect(res.body.health.db).toBe('up');
  });

  it('never leaks passwordHash on GET /api/admin/users', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.users.length).toBe(2);
    for (const u of res.body.users) {
      expect(u).not.toHaveProperty('passwordHash');
    }
  });

  it('never leaks GEMINI_API_KEY on GET /api/admin/ai and allows feature toggles', async () => {
    const res = await request(app)
      .get('/api/admin/ai')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain('GEMINI_API_KEY');
    expect(res.body.ai).toHaveProperty('features');

    const patch = await request(app)
      .patch('/api/admin/ai')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ features: { commentary: false } });
    expect(patch.status).toBe(200);
    expect(patch.body.ai.features.commentary).toBe(false);
  });

  it('stops all simulators on POST /api/admin/matches/stop-all', async () => {
    const res = await request(app)
      .post('/api/admin/matches/stop-all')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('stopped');
    expect(res.body.matchIds).toContain('demo');
    expect(res.body.matchIds).toContain('demo-2');
  });
});
