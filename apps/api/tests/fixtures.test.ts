import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

const mockTeams = [
  { id: 't1', name: 'Aurelia Strikers', shortName: 'AST', color: '#0EA5E9', _count: { players: 11 } },
  { id: 't2', name: 'Zephyr Titans', shortName: 'ZPT', color: '#F59E0B', _count: { players: 11 } },
];

const mockMatches = [
  {
    id: 'demo',
    title: 'Aurelia Strikers vs Zephyr Titans',
    status: 'LIVE',
    seriesName: 'KrikBuzz T20 Demo Series',
    venue: 'Aurelia National Stadium',
    isDemo: true,
    team1Id: 't1',
    team2Id: 't2',
    games: [
      {
        startedAt: new Date('2026-12-23T10:00:00.000Z'),
        innings: [
          {
            number: 1,
            runs: 120,
            wickets: 3,
            legalBalls: 84,
            target: null,
            battingTeam: mockTeams[0],
            bowlingTeam: mockTeams[1],
            deliveries: [{ stateAfter: { batters: {}, bowlers: {} } }],
          },
        ],
      },
    ],
  },
];

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    match: {
      findMany: vi.fn(async () => mockMatches),
    },
    matchInterruption: {
      findMany: vi.fn(async () => []),
    },
    team: {
      findMany: vi.fn(async () => mockTeams),
    },
    postMatchPresentation: {
      findMany: vi.fn(async () => []),
    },
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Phase Three Stage 2: Fixtures & Series', () => {
  it('GET /api/fixtures returns demo fixtures and filters by team', async () => {
    const all = await request(app).get('/api/fixtures');
    expect(all.status).toBe(200);
    expect(all.body.dataSource).toBe('DEMO_SIMULATION');
    expect(all.body.fixtures).toHaveLength(1);

    const filtered = await request(app).get('/api/fixtures?team=aurelia');
    expect(filtered.status).toBe(200);
    expect(filtered.body.fixtures).toHaveLength(1);

    const none = await request(app).get('/api/fixtures?team=nonexistent');
    expect(none.status).toBe(200);
    expect(none.body.fixtures).toHaveLength(0);
  });

  it('GET /api/series and /api/series/:id return grouped series and 404 for unknown', async () => {
    const list = await request(app).get('/api/series');
    expect(list.status).toBe(200);
    expect(list.body.series).toHaveLength(1);
    expect(list.body.series[0].id).toBe('krikbuzz-t20-demo-series');

    const detail = await request(app).get('/api/series/krikbuzz-t20-demo-series');
    expect(detail.status).toBe(200);
    expect(detail.body.teams).toHaveLength(2);
    expect(detail.body.matches).toHaveLength(1);

    const missing = await request(app).get('/api/series/does-not-exist');
    expect(missing.status).toBe(404);
  });
});
