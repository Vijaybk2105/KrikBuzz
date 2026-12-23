import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

const mockUsers = new Map<
  string,
  { id: string; email: string; name: string; passwordHash: string; role: 'FAN' | 'ADMIN' }
>();

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    match: {
      findUnique: vi.fn().mockResolvedValue({ lastSeq: 0n }),
    },
    user: {
      findUnique: vi.fn(async ({ where }: { where: { email?: string; id?: string } }) => {
        if (where.email) {
          return mockUsers.get(where.email) ?? null;
        }
        if (where.id) {
          for (const u of mockUsers.values()) {
            if (u.id === where.id) return u;
          }
        }
        return null;
      }),
      create: vi.fn(
        async ({
          data,
        }: {
          data: { name: string; email: string; passwordHash: string; role: 'FAN' | 'ADMIN' };
        }) => {
          const user = {
            id: '11111111-1111-4111-8111-111111111111',
            ...data,
          };
          mockUsers.set(data.email, user);
          return {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          };
        },
      ),
    },
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Phase 1: Health & Auth', () => {
  beforeEach(() => {
    mockUsers.clear();
  });

  it('GET /api/health returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      db: 'up',
      redis: { mode: 'memory', ready: true, errorCount: 0, lastError: null },
      simulator: { running: false, degraded: false, lastSeq: 0, lastBallAt: null },
    });
  });

  it('POST /api/auth/signup creates a FAN user and returns JWT', async () => {
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Test Fan',
      email: 'Fan@Example.com',
      password: 'password123',
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user).toEqual({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Test Fan',
      email: 'fan@example.com',
      role: 'FAN',
    });
  });

  it('POST /api/auth/signup returns 409 on duplicate email', async () => {
    await request(app).post('/api/auth/signup').send({
      name: 'Test Fan',
      email: 'fan@example.com',
      password: 'password123',
    });
    const res = await request(app).post('/api/auth/signup').send({
      name: 'Test Fan 2',
      email: 'fan@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_IN_USE');
  });

  it('POST /api/auth/login returns 200 on valid credentials and 401 on invalid', async () => {
    const hash = await bcrypt.hash('password123', 10);
    mockUsers.set('fan@example.com', {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Test Fan',
      email: 'fan@example.com',
      passwordHash: hash,
      role: 'FAN',
    });

    const ok = await request(app).post('/api/auth/login').send({
      email: 'fan@example.com',
      password: 'password123',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toBeTypeOf('string');

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'fan@example.com',
      password: 'wrongpassword',
    });
    expect(badPass.status).toBe(401);

    const badEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'password123',
    });
    expect(badEmail.status).toBe(401);
    expect(badPass.body.error.message).toBe(badEmail.body.error.message);
  });

  it('GET /api/auth/me requires valid Bearer token', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);
  });
});
