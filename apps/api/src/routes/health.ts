import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { simulator } from '../services/simulator.js';
import { eventBus } from '../events/eventBus.js';

export const healthRouter = Router();

healthRouter.get('/live', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

healthRouter.get('/', async (_req, res) => {
  const busStatus = eventBus.getStatus();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const match = await prisma.match.findUnique({
      where: { id: 'demo' },
      select: { lastSeq: true },
    });
    const simStatus = simulator.getStatus();

    res.status(200).json({
      status: simStatus.degraded ? 'degraded' : 'ok',
      db: 'up',
      redis: busStatus,
      simulator: {
        running: simStatus.running,
        degraded: simStatus.degraded,
        lastSeq: match ? Number(match.lastSeq) : simStatus.lastSeq,
        lastBallAt: simStatus.lastBallAt,
      },
    });
  } catch {
    const simStatus = simulator.getStatus();
    res.status(503).json({
      status: 'degraded',
      db: 'down',
      redis: busStatus,
      simulator: {
        running: simStatus.running,
        degraded: true,
        lastSeq: simStatus.lastSeq,
        lastBallAt: simStatus.lastBallAt,
      },
    });
  }
});
