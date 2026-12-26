import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

const t1 = { id: 't1', name: 'Aurelia Strikers', shortName: 'AST', color: '#0EA5E9' };
const t2 = { id: 't2', name: 'Zephyr Titans', shortName: 'ZPT', color: '#F59E0B' };

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    match: {
      findMany: vi.fn(async () => [
        {
          id: 'demo',
          seriesName: 'KrikBuzz T20 Demo Series',
          isDemo: true,
          team1Id: 't1',
          team2Id: 't2',
          games: [
            {
              status: 'COMPLETED',
              innings: [
                { number: 1, battingTeamId: 't1', bowlingTeamId: 't2', runs: 180, wickets: 5, legalBalls: 120, target: null, battingTeam: t1, bowlingTeam: t2 },
                { number: 2, battingTeamId: 't2', bowlingTeamId: 't1', runs: 160, wickets: 8, legalBalls: 120, target: 181, battingTeam: t2, bowlingTeam: t1 },
              ],
            },
          ],
        },
      ]),
    },
    team: {
      findMany: vi.fn(async () => [t1, t2]),
    },
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Phase Three Stage 3: Tournaments & Points Table', () => {
  it('computes points and NRR accurately from completed games', async () => {
    const res = await request(app).get('/api/tournaments/krikbuzz-t20-demo-series/standings');
    expect(res.status).toBe(200);
    expect(res.body.dataSource).toBe('IPL_2025_SIMULATION');
    expect(res.body.standings).toHaveLength(2);
    expect(res.body.standings[0].name).toBe('Aurelia Strikers');
    expect(res.body.standings[0].points).toBe(2);
    expect(res.body.standings[0].nrr).toBe(1);
    expect(res.body.standings[1].points).toBe(0);
    expect(res.body.standings[1].nrr).toBe(-1);
  });

  it('returns 404 for unknown tournament', async () => {
    const res = await request(app).get('/api/tournaments/unknown/standings');
    expect(res.status).toBe(404);
  });
});
