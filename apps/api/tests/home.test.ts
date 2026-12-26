import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

let dbDown = false;

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    match: {
      findMany: vi.fn(async () => {
        if (dbDown) {
          const err = new Error('Connection terminated unexpectedly') as Error & { code: string };
          err.code = 'ECONNRESET';
          throw err;
        }
        return [
          {
            id: 'demo',
            title: 'Aurelia Strikers vs Zephyr Titans',
            status: 'LIVE',
            seriesName: 'KrikBuzz T20 Demo Series',
            venue: 'Aurelia National Stadium',
            team1Id: 't1',
            team2Id: 't2',
            lastSeq: 120n,
            games: [
              {
                innings: [
                  {
                    number: 1,
                    runs: 156,
                    wickets: 4,
                    legalBalls: 102,
                    target: null,
                    battingTeam: { id: 't1', name: 'Aurelia Strikers', shortName: 'AST', color: '#0EA5E9' },
                    bowlingTeam: { id: 't2', name: 'Zephyr Titans', shortName: 'ZPT', color: '#F59E0B' },
                  },
                ],
              },
            ],
          },
        ];
      }),
    },
    matchInterruption: {
      findMany: vi.fn(async () => []),
    },
    postMatchPresentation: {
      findMany: vi.fn(async () => [
        {
          id: 'p1',
          matchId: 'demo',
          gameId: 'g0',
          winnerName: 'Royal Challengers Bengaluru',
          margin: '14 runs',
          playerOfMatchName: 'Virat Kohli',
          summary: 'Royal Challengers Bengaluru won by 14 runs.',
          createdAt: new Date('2026-12-23T10:00:00.000Z'),
        },
      ]),
    },
    team: {
      findMany: vi.fn(async () => [
        { id: 't1', name: 'Royal Challengers Bengaluru', shortName: 'RCB', color: '#EC1C24', _count: { players: 11 } },
        { id: 't2', name: 'Chennai Super Kings', shortName: 'CSK', color: '#FACC15', _count: { players: 11 } },
      ]),
    },
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Phase Three Stage 1: Home & Match Centre', () => {
  beforeEach(() => {
    dbDown = false;
  });

  it('GET /api/home returns demo disclosure, live matches, empty upcoming, results, and featured teams', async () => {
    const res = await request(app).get('/api/home');
    expect(res.status).toBe(200);
    expect(res.body.dataSource).toBe('IPL_2025_SIMULATION');
    expect(res.body.liveMatches).toHaveLength(1);
    expect(res.body.liveMatches[0].isDemo).toBe(true);
    expect(res.body.liveMatches[0].score.overs).toBe('17.0');
    expect(res.body.upcomingMatches).toEqual([]);
    expect(res.body.recentResults).toHaveLength(1);
    expect(res.body.featuredTeams).toHaveLength(2);
  });

  it('GET /api/home returns 503 SERVICE_UNAVAILABLE during DB outage', async () => {
    dbDown = true;
    const res = await request(app).get('/api/home');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });
});
