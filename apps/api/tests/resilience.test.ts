import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

let dbDown = false;

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    $queryRaw: vi.fn(async () => {
      if (dbDown) {
        const err = new Error('Connection terminated unexpectedly') as Error & { code: string };
        err.code = 'ECONNRESET';
        throw err;
      }
      return [{ '?column?': 1 }];
    }),
    match: {
      findUnique: vi.fn(async () => {
        if (dbDown) throw new Error('Connection terminated unexpectedly');
        return { lastSeq: 42n };
      }),
    },
    user: {
      findUnique: vi.fn(async () => {
        if (dbDown) {
          const err = new Error("Can't reach database server") as Error & { code: string };
          err.code = 'P1001';
          throw err;
        }
        return null;
      }),
    },
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Resilience & Outage Handling', () => {
  beforeEach(() => {
    dbDown = false;
  });

  it('GET /api/health returns 503 with db: down during DB outage and recovers to 200', async () => {
    dbDown = true;
    const downRes = await request(app).get('/api/health');
    expect(downRes.status).toBe(503);
    expect(downRes.body.db).toBe('down');
    expect(downRes.body.status).toBe('degraded');

    dbDown = false;
    const upRes = await request(app).get('/api/health');
    expect(upRes.status).toBe(200);
    expect(upRes.body.db).toBe('up');
  });

  it('POST /api/auth/login returns 503 SERVICE_UNAVAILABLE during DB outage (not 401 or 500)', async () => {
    dbDown = true;
    const res = await request(app).post('/api/auth/login').send({
      email: 'fan@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });
});
