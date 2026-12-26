import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { CreatePredictionSchema } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const predictionsRouter = Router();

const predictionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'Too many prediction attempts. Please wait a moment.' },
    });
  },
});

predictionsRouter.post(
  '/:id/predictions',
  requireAuth,
  requireRole('FAN', 'ADMIN'),
  predictionLimiter,
  async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const { bucket } = CreatePredictionSchema.parse(req.body);
    const userId = req.user!.id;

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const result = await prisma.$transaction(async (tx) => {
      // Lock the open over_window row with FOR SHARE so it cannot be locked mid-submit
      const openWindows = await tx.$queryRaw<
        Array<{ id: string; inningsId: string; over: number; status: string; inningsNumber: number }>
      >`
        SELECT ow.id, ow."inningsId", ow.over, ow.status, i.number as "inningsNumber"
        FROM over_windows ow
        JOIN innings i ON i.id = ow."inningsId"
        WHERE i."gameId" = ${match.currentGameId}::uuid
          AND ow.status = 'OPEN'
        ORDER BY i.number DESC, ow.over ASC
        LIMIT 1
        FOR SHARE OF ow
      `;

      const win = openWindows[0];
      if (!win) {
        throw new AppError(409, 'WINDOW_LOCKED', 'No open over window available for prediction');
      }

      try {
        const created = await tx.prediction.create({
          data: {
            userId,
            overWindowId: win.id,
            matchId,
            bucket,
          },
        });
        return {
          id: created.id,
          innings: win.inningsNumber,
          over: win.over,
          bucket: created.bucket,
        };
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code;
        if (code === 'P2002') {
          throw new AppError(409, 'DUPLICATE_PREDICTION', 'You have already predicted for this over');
        }
        throw err;
      }
    });

    res.status(201).json({ prediction: result });
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/:id/leaderboard', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const rows = await prisma.$queryRaw<
      Array<{ userId: string; name: string; points: bigint; exact: bigint; adjacent: bigint }>
    >`
      SELECT
        u.id as "userId",
        u.name,
        COALESCE(SUM(p.points), 0) as points,
        COUNT(*) FILTER (WHERE p.points = 10) as exact,
        COUNT(*) FILTER (WHERE p.points = 5) as adjacent
      FROM predictions p
      JOIN users u ON u.id = p."userId"
      WHERE p."matchId" = ${matchId} AND p.points IS NOT NULL
      GROUP BY u.id, u.name
      ORDER BY points DESC, exact DESC, u.name ASC
      LIMIT 50
    `;

    res.status(200).json({
      leaderboard: rows.map((r, idx) => ({
        rank: idx + 1,
        userId: r.userId,
        name: r.name,
        points: Number(r.points),
        exact: Number(r.exact),
        adjacent: Number(r.adjacent),
      })),
    });
  } catch (err) {
    next(err);
  }
});

predictionsRouter.get('/:id/predictions/me', requireAuth, async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const preds = await prisma.prediction.findMany({
      where: { matchId, userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: {
        overWindow: {
          select: { over: true, status: true, runs: true, innings: { select: { number: true } } },
        },
      },
    });

    res.status(200).json({
      predictions: preds.map((p) => ({
        id: p.id,
        innings: p.overWindow.innings.number,
        over: p.overWindow.over,
        bucket: p.bucket,
        points: p.points,
        status: p.overWindow.status,
        actualRuns: p.overWindow.runs,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});
