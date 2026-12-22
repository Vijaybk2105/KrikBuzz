import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { simulator } from '../services/simulator.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const match = await prisma.match.findUnique({
      where: { id: 'demo' },
      select: { lastSeq: true },
    });
    const simStatus = simulator.getStatus();

    res.status(200).json({
      status: 'ok',
      db: 'up',
      simulator: {
        running: simStatus.running,
        lastSeq: match ? Number(match.lastSeq) : simStatus.lastSeq,
        lastBallAt: simStatus.lastBallAt,
      },
    });
  } catch {
    res.status(503).json({
      status: 'error',
      db: 'down',
      simulator: {
        running: false,
        lastSeq: 0,
        lastBallAt: null,
      },
    });
  }
});
