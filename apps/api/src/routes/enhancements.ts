import { Router } from 'express';
import { z } from 'zod';
import {
  calculateRevisedDlsTarget,
  formatDismissalLine,
  formatDismissalText,
  formatOvers,
  isBowlerWicket,
  type DismissalType,
  type InningsState,
} from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { eventBus } from '../events/eventBus.js';
import { simulator } from '../services/simulator.js';
import { env } from '../config/env.js';

export const enhancementsRouter = Router();

enhancementsRouter.get('/:id/scorecard', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const inningsList = await prisma.innings.findMany({
      where: { gameId: match.currentGameId },
      orderBy: { number: 'asc' },
      include: {
        battingTeam: { select: { id: true, name: true, shortName: true, color: true } },
        bowlingTeam: { select: { id: true, name: true, shortName: true, color: true } },
        deliveries: { orderBy: { seq: 'asc' } },
      },
    });

    const players = await prisma.player.findMany({ select: { id: true, name: true } });
    const playerMap = new Map(players.map((p) => [p.id, p.name]));

    const scorecard = inningsList.map((inn) => {
      const last = inn.deliveries[inn.deliveries.length - 1];
      const state = last ? (last.stateAfter as unknown as InningsState) : null;
      const dismissalByPlayer = new Map<string, string>();
      const fallOfWickets = inn.deliveries
        .filter((d) => d.isWicket)
        .map((d) => {
          const s = d.stateAfter as unknown as InningsState;
          const playerOutName = d.dismissedPlayerId ? playerMap.get(d.dismissedPlayerId) ?? null : null;
          const bowlerName = playerMap.get(d.bowlerId) ?? null;
          const fielderName = d.fielderId ? playerMap.get(d.fielderId) ?? null : null;
          const dismissalMethod = d.dismissalType
            ? formatDismissalText({
                dismissalType: d.dismissalType,
                bowlerName,
                fielderName,
                bowlerId: d.bowlerId,
                fielderId: d.fielderId,
              })
            : null;
          if (d.dismissedPlayerId && dismissalMethod) {
            dismissalByPlayer.set(d.dismissedPlayerId, dismissalMethod);
          }
          const dismissalLine = d.dismissalType
            ? formatDismissalLine({
                playerOutName,
                dismissalType: d.dismissalType,
                bowlerName,
                fielderName,
                bowlerId: d.bowlerId,
                fielderId: d.fielderId,
              })
            : null;
          return {
            wicketNumber: s.wickets,
            runs: s.runs,
            overs: formatOvers(s.legalBalls),
            playerOutId: d.dismissedPlayerId,
            playerOutName,
            dismissalType: d.dismissalType,
            dismissalText: dismissalLine,
            isBowlerWicket: d.dismissalType ? isBowlerWicket(d.dismissalType as DismissalType) : true,
          };
        });

      const batters = state
        ? Object.values(state.batters).map((b) => {
            const enriched = dismissalByPlayer.get(b.id);
            const rawText = b.dismissalText;
            const looksRawEnum = Boolean(rawText && /^[A-Z_]+$/.test(rawText));
            return {
              ...b,
              dismissalText: b.isOut ? (enriched ?? (looksRawEnum ? formatDismissalText({ dismissalType: rawText! }) : rawText)) : null,
            };
          })
        : [];

      return {
        number: inn.number,
        battingTeam: inn.battingTeam,
        bowlingTeam: inn.bowlingTeam,
        runs: inn.runs,
        wickets: inn.wickets,
        overs: formatOvers(inn.legalBalls),
        target: inn.target,
        extras: state?.extras ?? { wides: 0, noBalls: 0, byes: 0, legByes: 0, total: 0 },
        strikerId: state?.strikerId ?? null,
        nonStrikerId: state?.nonStrikerId ?? null,
        bowlerId: state?.bowlerId ?? null,
        batters,
        bowlers: state ? Object.values(state.bowlers) : [],
        fallOfWickets,
      };
    });

    res.status(200).json({ matchId, scorecard });
  } catch (err) {
    next(err);
  }
});

enhancementsRouter.get('/:id/squads', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { team1Id: true, team2Id: true },
    });
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }
    const teamIds = [match.team1Id, match.team2Id].filter((id): id is string => Boolean(id));
    const teams = await prisma.team.findMany({
      where: teamIds.length === 2 ? { id: { in: teamIds } } : undefined,
      orderBy: { name: 'asc' },
      include: {
        players: { orderBy: { jerseyNumber: 'asc' } },
        coachingStaff: { orderBy: { role: 'asc' } },
      },
    });
    res.status(200).json({ teams, isFictionalDemo: false, isSimulation: true, season: 'IPL 2025' });
  } catch (err) {
    next(err);
  }
});

enhancementsRouter.get('/:id/presentation', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({
      where: { id: matchId },
      select: { team1Id: true, team2Id: true },
    });
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }
    const validTeamIds = [match.team1Id, match.team2Id].filter((id): id is string => Boolean(id));
    const presentation = await prisma.postMatchPresentation.findFirst({
      where: {
        matchId,
        ...(validTeamIds.length === 2
          ? {
              OR: [{ winnerTeamId: { in: validTeamIds } }, { winnerTeamId: null }],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ presentation: presentation ?? null });
  } catch (err) {
    next(err);
  }
});

enhancementsRouter.get('/:id/weather', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const active = await prisma.matchInterruption.findFirst({
      where: { matchId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ interruption: active ?? null });
  } catch (err) {
    next(err);
  }
});

const WeatherActionSchema = z.object({
  action: z.enum(['interrupt', 'update', 'dls', 'resume', 'abandon']),
  state: z.string().optional(),
  reason: z.string().optional(),
  weatherInfo: z.string().optional(),
  inspectionTime: z.string().optional(),
  inspectionStatus: z.string().optional(),
  expectedResumption: z.string().optional(),
  oversLost: z.coerce.number().int().min(0).max(20).optional(),
});

enhancementsRouter.post('/:id/weather', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const body = WeatherActionSchema.parse(req.body);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const latestInn = await prisma.innings.findFirst({
      where: { gameId: match.currentGameId },
      orderBy: { number: 'desc' },
    });
    const inningsNum = latestInn?.number ?? 1;

    if (body.action === 'interrupt') {
      await prisma.matchInterruption.updateMany({
        where: { matchId, isActive: true },
        data: { isActive: false },
      });
      const created = await prisma.matchInterruption.create({
        data: {
          matchId,
          gameId: match.currentGameId,
          innings: inningsNum,
          state: body.state ?? 'RAIN_INTERRUPTED',
          reason: body.reason ?? 'Rain interruption — players off the field, covers on.',
          weatherInfo: body.weatherInfo ?? 'Light to moderate rain',
          inspectionTime: body.inspectionTime ?? null,
          inspectionStatus: body.inspectionStatus ?? 'Scheduled',
          expectedResumption: body.expectedResumption ?? null,
          isActive: true,
        },
      });
      eventBus.publish({ type: 'rain_delay', matchId, payload: created });
      res.status(201).json({ interruption: created });
      return;
    }

    const active = await prisma.matchInterruption.findFirst({
      where: { matchId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    if (!active) {
      throw new AppError(404, 'NO_ACTIVE_INTERRUPTION', 'No active weather interruption found');
    }

    if (body.action === 'update') {
      const updated = await prisma.matchInterruption.update({
        where: { id: active.id },
        data: {
          state: body.state ?? active.state,
          weatherInfo: body.weatherInfo ?? active.weatherInfo,
          inspectionTime: body.inspectionTime ?? active.inspectionTime,
          inspectionStatus: body.inspectionStatus ?? active.inspectionStatus,
          expectedResumption: body.expectedResumption ?? active.expectedResumption,
        },
      });
      eventBus.publish({ type: 'inspection_update', matchId, payload: updated });
      res.status(200).json({ interruption: updated });
      return;
    }

    if (body.action === 'dls') {
      const oversLost = body.oversLost ?? 0;
      const inn1 = await prisma.innings.findFirst({
        where: { gameId: match.currentGameId, number: 1 },
      });
      const dls = calculateRevisedDlsTarget({
        team1Runs: inn1?.runs ?? 160,
        oversAvailableBefore: 20,
        oversLost,
        wicketsLostAtInterruption: latestInn?.wickets ?? 0,
        legalBallsBowledInInnings2: latestInn?.legalBalls ?? 0,
      });

      const updated = await prisma.matchInterruption.update({
        where: { id: active.id },
        data: {
          oversLost,
          resourcesBefore: dls.resourcesBefore,
          resourcesAfter: dls.resourcesAfter,
          revisedTarget: dls.revisedTarget,
          state: dls.isMatchAbandoned ? 'MATCH_ABANDONED' : active.state,
        },
      });

      if (!dls.isMatchAbandoned) {
        if (latestInn?.number === 2) {
          await prisma.innings.update({
            where: { id: latestInn.id },
            data: { target: dls.revisedTarget },
          });
        }
        simulator.get(matchId).applyDlsOverride(
          dls.revisedMaxOvers,
          latestInn?.number === 2 ? dls.revisedTarget : null,
        );
      }

      eventBus.publish({ type: 'dls_update', matchId, payload: { interruption: updated, dls } });
      res.status(200).json({ interruption: updated, dls });
      return;
    }

    if (body.action === 'resume') {
      const updated = await prisma.matchInterruption.update({
        where: { id: active.id },
        data: { state: 'PLAY_RESUMED', isActive: false },
      });
      eventBus.publish({ type: 'resumption_update', matchId, payload: updated });
      res.status(200).json({ interruption: updated });
      return;
    }

    if (body.action === 'abandon') {
      const updated = await prisma.matchInterruption.update({
        where: { id: active.id },
        data: { state: 'MATCH_ABANDONED', isActive: false },
      });
      await prisma.game.update({
        where: { id: match.currentGameId },
        data: { status: 'ABANDONED', result: 'Match abandoned due to rain' },
      });
      eventBus.publish({ type: 'match_status', matchId, payload: { status: 'ABANDONED' } });
      res.status(200).json({ interruption: updated });
      return;
    }
  } catch (err) {
    next(err);
  }
});

enhancementsRouter.get('/:id/innings-summaries', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const insights = await prisma.insight.findMany({
      where: { gameId: match.currentGameId, type: 'OVER_SUMMARY' },
      orderBy: { seq: 'asc' },
    });

    const summaries = insights
      .map((i) => {
        const f = i.facts as { inningsNumber?: number; highlights?: string[] };
        if (!f.inningsNumber || !Array.isArray(f.highlights)) return null;
        return { innings: f.inningsNumber, highlights: f.highlights };
      })
      .filter((x): x is { innings: number; highlights: string[] } => Boolean(x));

    res.status(200).json({ matchId, summaries });
  } catch (err) {
    next(err);
  }
});

enhancementsRouter.get('/:id/push/vapid-public-key', (_req, res) => {
  res.status(200).json({ publicKey: env.VAPID_PUBLIC_KEY || null });
});

const PushSubscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

enhancementsRouter.post('/:id/push/subscribe', requireAuth, async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const body = PushSubscribeSchema.parse(req.body);
    await prisma.pushSubscription.upsert({
      where: { endpoint: body.endpoint },
      create: {
        matchId,
        endpoint: body.endpoint,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
      },
      update: {
        matchId,
        p256dh: body.keys.p256dh,
        auth: body.keys.auth,
      },
    });
    res.status(201).json({ subscribed: true });
  } catch (err) {
    next(err);
  }
});

enhancementsRouter.post('/:id/push/unsubscribe', requireAuth, async (req, res, next) => {
  try {
    const { endpoint } = z.object({ endpoint: z.string().url() }).parse(req.body);
    await prisma.pushSubscription.deleteMany({ where: { endpoint } });
    res.status(200).json({ subscribed: false });
  } catch (err) {
    next(err);
  }
});
