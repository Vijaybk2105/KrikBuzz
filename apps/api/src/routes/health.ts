import { Router } from 'express';
import { prisma } from '../db/prisma.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    const match = await prisma.match.findUnique({
      where: { id: 'demo' },
      select: { lastSeq: true },
    });

    res.status(200).json({
      status: 'ok',
      db: 'up',
      simulator: {
        running: false,
        lastSeq: match ? Number(match.lastSeq) : 0,
        lastBallAt: null,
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
