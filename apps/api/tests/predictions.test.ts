import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { signAuthToken } from '../src/middleware/auth.js';

const mockAdmin = {
  id: '00000000-0000-0000-0000-000000000011',
  email: 'admin@krikbuzz.test',
  name: 'Admin Tester',
  role: 'ADMIN' as const,
};

const mockFan = {
  id: '00000000-0000-0000-0000-000000000012',
  email: 'fan@krikbuzz.test',
  name: 'Fan Tester',
  role: 'FAN' as const,
};

let mockOpenWindows: Array<{ id: string; inningsId: string; over: number; status: string; inningsNumber: number }> = [];
let mockDuplicate = false;

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === mockAdmin.id ? mockAdmin : where.id === mockFan.id ? mockFan : null,
        ),
      ),
    },
    match: {
      findUnique: vi.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === 'demo'
            ? { id: 'demo', title: 'RCB vs CSK', currentGameId: '00000000-0000-0000-0000-000000000099' }
            : null,
        ),
      ),
    },
    $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        $queryRaw: vi.fn(() => Promise.resolve(mockOpenWindows)),
        prediction: {
          create: vi.fn(() => {
            if (mockDuplicate) {
              const err = new Error('Unique constraint') as Error & { code: string };
              err.code = 'P2002';
              return Promise.reject(err);
            }
            return Promise.resolve({
              id: 'pred-1',
              overWindowId: 'win-1',
              bucket: '7-9',
            });
          }),
        },
      };
      return fn(tx);
    }),
    prediction: {
      findMany: vi.fn(() => Promise.resolve([])),
    },
    chatMessage: {
      create: vi.fn(({ data }: { data: { matchId: string; userId: string; body: string } }) =>
        Promise.resolve({
          id: 'chat-1',
          matchId: data.matchId,
          userId: data.userId,
          body: data.body,
          createdAt: new Date('2026-01-01T00:00:00Z'),
          user: { name: 'Tester' },
        }),
      ),
    },
    $queryRaw: vi.fn(() => Promise.resolve([])),
  },
}));

import { createApp } from '../src/app.js';

describe('Score Prediction Authorization & Validation', () => {
  const app = createApp();
  const adminToken = signAuthToken(mockAdmin.id, 'ADMIN');
  const fanToken = signAuthToken(mockFan.id, 'FAN');

  beforeEach(() => {
    vi.clearAllMocks();
    mockDuplicate = false;
    mockOpenWindows = [
      { id: 'win-1', inningsId: 'inn-1', over: 5, status: 'OPEN', inningsNumber: 1 },
    ];
  });

  it('allows registered FAN users to submit predictions', async () => {
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ bucket: '7-9' });
    expect(res.status).toBe(201);
    expect(res.body.prediction.bucket).toBe('7-9');
  });

  it('allows ADMIN users to submit predictions (no Insufficient Permission)', async () => {
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ bucket: '7-9' });
    expect(res.status).toBe(201);
    expect(res.body.prediction.over).toBe(5);
  });

  it('rejects unauthenticated guests with 401', async () => {
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .send({ bucket: '7-9' });
    expect(res.status).toBe(401);
  });

  it('rejects invalid bearer tokens with 401', async () => {
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', 'Bearer invalid.token.value')
      .send({ bucket: '7-9' });
    expect(res.status).toBe(401);
  });

  it('returns 409 when window is locked', async () => {
    mockOpenWindows = [];
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ bucket: '7-9' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('WINDOW_LOCKED');
  });

  it('returns 409 on duplicate prediction for the same over', async () => {
    mockDuplicate = true;
    const res = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ bucket: '7-9' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('DUPLICATE_PREDICTION');
  });

  it('returns 404 for unknown match ID', async () => {
    const res = await request(app)
      .post('/api/matches/unknown-id/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ bucket: '7-9' });
    expect(res.status).toBe(404);
  });
});
