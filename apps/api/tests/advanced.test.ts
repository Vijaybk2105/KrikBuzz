import { describe, it, expect, vi } from 'vitest';
import { InMemoryEventBus } from '../src/events/eventBus.js';

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret-at-least-32-chars-long!!';
process.env.NODE_ENV = 'test';

vi.mock('../src/db/prisma.js', () => ({
  prisma: {
    insight: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({}),
    },
    innings: {
      findUnique: vi.fn().mockResolvedValue({
        runs: 168,
        wickets: 5,
        legalBalls: 120,
        battingTeam: { name: 'Aurelia Strikers' },
        bowlingTeam: { name: 'Zephyr Titans' },
        deliveries: [],
      }),
    },
  },
}));

const { generateInningsSummary } = await import('../src/services/inningsSummary.js');

describe('Advanced Features: EventBus & Innings Summary', () => {
  it('InMemoryEventBus delivers published events to subscribers', () => {
    const bus = new InMemoryEventBus();
    const received: string[] = [];
    const unsub = bus.subscribe((ev) => received.push(ev.type));
    bus.publish({ type: 'match_status', matchId: 'demo', payload: { status: 'LIVE' } });
    unsub();
    expect(received).toEqual(['match_status']);
  });

  it('generateInningsSummary returns exactly 3 highlights with deterministic fallback', async () => {
    const highlights = await generateInningsSummary('game-1', 'demo', 1, 120);
    expect(highlights).toHaveLength(3);
    expect(highlights[0]).toContain('Aurelia Strikers');
  });
});
