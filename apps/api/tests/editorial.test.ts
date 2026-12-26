import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    match: {
      findMany: vi.fn(async () => [{ team1Id: 't1', team2Id: 't2' }]),
    },
    team: {
      findMany: vi.fn(async () => [
        { id: 't1', name: 'Royal Challengers Bengaluru' },
        { id: 't2', name: 'Chennai Super Kings' },
      ]),
    },
    postMatchPresentation: {
      findMany: vi.fn(async () => [
        {
          id: 'r1',
          matchId: 'demo',
          winnerName: 'Royal Challengers Bengaluru',
          margin: '12 runs',
          summary: 'Royal Challengers Bengaluru won by 12 runs.',
          playerOfMatchName: 'Virat Kohli',
          createdAt: new Date('2026-12-23T10:00:00.000Z'),
        },
      ]),
    },
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Phase Three Stages 7-8: News & Rankings', () => {
  it('GET /api/news returns providerConfigured=false and demoRecaps only', async () => {
    const res = await request(app).get('/api/news');
    expect(res.status).toBe(200);
    expect(res.body.providerConfigured).toBe(false);
    expect(res.body.articles).toEqual([]);
    expect(res.body.demoRecaps).toHaveLength(1);
    expect(res.body.demoRecaps[0].isDemo).toBe(true);
  });

  it('GET /api/rankings returns providerConfigured=false and empty rankings', async () => {
    const res = await request(app).get('/api/rankings?format=ODI&category=bowling');
    expect(res.status).toBe(200);
    expect(res.body.providerConfigured).toBe(false);
    expect(res.body.format).toBe('ODI');
    expect(res.body.category).toBe('bowling');
    expect(res.body.rankings).toEqual([]);
  });
});
