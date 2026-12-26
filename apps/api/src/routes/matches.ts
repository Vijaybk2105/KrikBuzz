import { Router } from 'express';
import { z } from 'zod';
import {
  SimulateActionSchema,
  formatDismissalLine,
  formatOvers,
  getDeliveryDisplayLabel,
  isBowlerWicket,
  type Ball,
  type DismissalType,
  type ExtraType,
} from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { simulator } from '../services/simulator.js';

export const matchesRouter = Router();

const SinceQuerySchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
});

matchesRouter.get('/', async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      where: { isDemo: true },
      orderBy: { id: 'asc' },
      take: 2,
      include: {
        games: {
          orderBy: { cycle: 'desc' },
          take: 1,
          include: {
            innings: {
              orderBy: { number: 'desc' },
              take: 1,
              include: {
                battingTeam: { select: { id: true, name: true, shortName: true, color: true } },
                bowlingTeam: { select: { id: true, name: true, shortName: true, color: true } },
              },
            },
          },
        },
      },
    });

    res.status(200).json({
      matches: matches.map((m) => {
        const game = m.games[0];
        const inn = game?.innings[0];
        return {
          id: m.id,
          title: m.title,
          status: m.status,
          seriesName: m.seriesName,
          venue: m.venue,
          teams: inn ? [inn.battingTeam, inn.bowlingTeam] : [],
          score: inn
            ? {
                runs: inn.runs,
                wickets: inn.wickets,
                overs: formatOvers(inn.legalBalls),
                target: inn.target,
              }
            : null,
          lastSeq: Number(m.lastSeq),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.get('/:id/balls', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const { since } = SinceQuerySchema.parse(req.query);
    const limit = 1000;

    const deliveries = await prisma.delivery.findMany({
      where: {
        matchId,
        seq: { gt: BigInt(since) },
      },
      orderBy: { seq: 'asc' },
      take: limit + 1,
      include: {
        innings: {
          include: {
            game: { select: { cycle: true } },
          },
        },
      },
    });

    const hasMore = deliveries.length > limit;
    const page = hasMore ? deliveries.slice(0, limit) : deliveries;

    const players = await prisma.player.findMany({ select: { id: true, name: true } });
    const playerMap = new Map(players.map((p) => [p.id, p.name]));

    const balls: Ball[] = page.map((d) => {
      const stateAfter = d.stateAfter as { runs?: number; wickets?: number; legalBalls?: number; target?: number | null };
      return {
        seq: Number(d.seq),
        matchId: d.matchId,
        cycle: d.innings.game.cycle,
        innings: d.innings.number,
        over: d.over,
        ball: d.isLegal ? d.ball : 0,
        displayLabel: getDeliveryDisplayLabel({
          over: d.over,
          ball: d.ball,
          isLegal: d.isLegal,
          extraType: (d.extraType as ExtraType | null) ?? null,
        }),
        striker: { id: d.strikerId, name: playerMap.get(d.strikerId) ?? 'Batter' },
        nonStriker: { id: d.nonStrikerId, name: playerMap.get(d.nonStrikerId) ?? 'Non-Striker' },
        bowler: { id: d.bowlerId, name: playerMap.get(d.bowlerId) ?? 'Bowler' },
        batterRuns: d.batterRuns,
        extraRuns: d.extraRuns,
        extraType: d.extraType as Ball['extraType'],
        totalRuns: d.totalRuns,
        isLegal: d.isLegal,
        isFreeHit: d.isFreeHit,
        wicket: d.isWicket && d.dismissalType && d.dismissedPlayerId
          ? {
              type: d.dismissalType as NonNullable<Ball['wicket']>['type'],
              playerOut: { id: d.dismissedPlayerId, name: playerMap.get(d.dismissedPlayerId) ?? 'Batter' },
              fielder: d.fielderId ? { id: d.fielderId, name: playerMap.get(d.fielderId) ?? 'Fielder' } : null,
              isBowlerWicket: isBowlerWicket(d.dismissalType as DismissalType),
              description: formatDismissalLine({
                playerOutName: playerMap.get(d.dismissedPlayerId) ?? 'Batter',
                dismissalType: d.dismissalType,
                bowlerName: playerMap.get(d.bowlerId) ?? null,
                fielderName: d.fielderId ? playerMap.get(d.fielderId) ?? null : null,
                bowlerId: d.bowlerId,
                fielderId: d.fielderId,
              }),
            }
          : null,
        commentary: d.commentary,
        score: {
          runs: stateAfter.runs ?? 0,
          wickets: stateAfter.wickets ?? 0,
          overs: formatOvers(stateAfter.legalBalls ?? 0),
          target: stateAfter.target ?? null,
        },
        timestamp: d.createdAt.toISOString(),
      };
    });

    res.status(200).json({
      matchId,
      balls,
      lastSeq: Number(match.lastSeq),
      hasMore,
    });
  } catch (err) {
    next(err);
  }
});

matchesRouter.post('/:id/simulate', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const { action } = SimulateActionSchema.parse(req.body);
    const sim = simulator.get(matchId);
    if (action === 'start') {
      await sim.start();
    } else if (action === 'stop') {
      await sim.stop();
    } else if (action === 'reset') {
      await sim.reset();
    }

    const status = sim.getStatus();
    res.status(200).json({
      status: status.running ? 'running' : 'stopped',
      lastSeq: status.lastSeq,
    });
  } catch (err) {
    next(err);
  }
});
