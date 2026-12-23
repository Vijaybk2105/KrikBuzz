import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

const t1 = { id: 't1', name: 'Aurelia Strikers', shortName: 'AST', color: '#0EA5E9' };
const p1 = {
  id: 'p1',
  name: 'Rohan Varma',
  jerseyNumber: 7,
  role: 'BATTER',
  battingStyle: 'Right-hand bat',
  bowlingStyle: 'Right-arm medium',
  nationality: 'Fictional',
  isCaptain: true,
  isViceCaptain: false,
  isWicketkeeper: false,
  battingRating: 88,
  bowlingRating: 25,
  careerStats: { matches: 42, runs: 1584, wickets: 2 },
  team: t1,
};

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    player: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => (where.id === 'p1' ? p1 : null)),
      findMany: vi.fn(async () => [p1]),
      count: vi.fn(async () => 1),
    },
    delivery: {
      findMany: vi.fn(async () => [
        { strikerId: 'p1', bowlerId: 'b1', batterRuns: 4, totalRuns: 4, extraType: null, isLegal: true, isWicket: false, dismissalType: null, dismissedPlayerId: null },
      ]),
    },
    team: {
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
        where.id === 't1' ? { ...t1, players: [p1], coachingStaff: [] } : null,
      ),
      findMany: vi.fn(async () => [t1]),
    },
    match: {
      findMany: vi.fn(async () => [
        { id: 'demo', title: 'Aurelia Strikers vs Zephyr Titans', status: 'LIVE', venue: 'Aurelia Stadium', seriesName: 'Demo' },
      ]),
    },
  },
}));

const { createApp } = await import('../src/app.js');
const app = createApp();

describe('Phase Three Stages 4-6: Players, Teams & Search', () => {
  it('GET /api/players/:id returns profile and recent stats, 404 when missing', async () => {
    const ok = await request(app).get('/api/players/p1');
    expect(ok.status).toBe(200);
    expect(ok.body.player.name).toBe('Rohan Varma');
    expect(ok.body.player.recentDemoStats.batting.runs).toBe(4);

    const missing = await request(app).get('/api/players/missing');
    expect(missing.status).toBe(404);
  });

  it('GET /api/teams/:id returns squad and matches, 404 when missing', async () => {
    const ok = await request(app).get('/api/teams/t1');
    expect(ok.status).toBe(200);
    expect(ok.body.team.name).toBe('Aurelia Strikers');
    expect(ok.body.matches).toHaveLength(1);

    const missing = await request(app).get('/api/teams/missing');
    expect(missing.status).toBe(404);
  });

  it('GET /api/search returns matching players, teams, and matches', async () => {
    const empty = await request(app).get('/api/search?q=');
    expect(empty.status).toBe(200);
    expect(empty.body.players).toEqual([]);

    const res = await request(app).get('/api/search?q=rohan');
    expect(res.status).toBe(200);
    expect(res.body.players).toHaveLength(1);
    expect(res.body.teams).toHaveLength(1);
    expect(res.body.matches).toHaveLength(1);
  });
});
