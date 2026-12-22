import { Router } from 'express';
import {
  computeCRR,
  computeMatchPulse,
  computeRRR,
  computeWinProbability,
  formatOvers,
  type InningsState,
} from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export const analyticsRouter = Router();

analyticsRouter.get('/:id', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const latestDelivery = await prisma.delivery.findFirst({
      where: { matchId },
      orderBy: { seq: 'desc' },
    });

    const state = latestDelivery
      ? (latestDelivery.stateAfter as unknown as InningsState)
      : null;

    res.status(200).json({
      match: {
        id: match.id,
        title: match.title,
        status: match.status,
        lastSeq: Number(match.lastSeq),
      },
      state,
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/:id/analytics', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const deliveries = await prisma.delivery.findMany({
      where: { matchId, innings: { gameId: match.currentGameId } },
      orderBy: { seq: 'asc' },
      select: {
        seq: true,
        over: true,
        totalRuns: true,
        isWicket: true,
        batterRuns: true,
        stateAfter: true,
      },
    });

    if (deliveries.length === 0) {
      res.status(200).json({
        crr: null,
        rrr: null,
        projectedScore: null,
        pulse: { value: 0, state: 'balanced' },
        winProbability: null,
        runsPerOver: [],
      });
      return;
    }

    const latest = deliveries[deliveries.length - 1]!;
    const state = latest.stateAfter as unknown as InningsState;
    const [battingTeam, bowlingTeam] = await Promise.all([
      prisma.team.findUnique({ where: { id: state.battingTeamId }, select: { name: true, shortName: true } }),
      prisma.team.findUnique({ where: { id: state.bowlingTeamId }, select: { name: true, shortName: true } }),
    ]);
    const crr = computeCRR(state.runs, state.legalBalls);
    const rrr = computeRRR(state.runs, state.target, state.legalBalls, state.maxOvers);
    const oversRemaining = Math.max(0, state.maxOvers - state.legalBalls / 6);
    const projectedScore = crr !== null ? Math.round(state.runs + crr * oversRemaining) : null;

    const pulse = computeMatchPulse(deliveries);
    const winProbability = computeWinProbability(state, 500);

    const overMap = new Map<number, { over: number; runs: number; wickets: number }>();
    for (const d of deliveries) {
      const entry = overMap.get(d.over) ?? { over: d.over + 1, runs: 0, wickets: 0 };
      entry.runs += d.totalRuns;
      if (d.isWicket) entry.wickets += 1;
      overMap.set(d.over, entry);
    }

    res.status(200).json({
      battingTeamName: battingTeam?.name ?? 'Batting Team',
      bowlingTeamName: bowlingTeam?.name ?? 'Bowling Team',
      crr: crr ? Number(crr.toFixed(2)) : null,
      rrr: rrr ? Number(rrr.toFixed(2)) : null,
      projectedScore,
      pulse,
      winProbability,
      runsPerOver: Array.from(overMap.values()),
      overs: formatOvers(state.legalBalls),
    });
  } catch (err) {
    next(err);
  }
});
