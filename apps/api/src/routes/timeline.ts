import { Router } from 'express';
import { formatDismissalLine, formatOvers, getDeliveryDisplayLabel, isBowlerWicket, type DismissalType, type ExtraType, type InningsState } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { aiService } from '../services/ai.js';

export const timelineRouter = Router();

timelineRouter.get('/:id/timeline', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const inningsFilter = req.query.innings ? Number(req.query.innings) : null;
    const eventTypeFilter = req.query.eventType ? String(req.query.eventType).toUpperCase() : null;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const [deliveries, interruptions, players] = await Promise.all([
      prisma.delivery.findMany({
        where: {
          matchId,
          innings: {
            gameId: match.currentGameId,
            ...(inningsFilter ? { number: inningsFilter } : {}),
          },
        },
        orderBy: { seq: 'desc' },
        take: limit,
        include: { innings: { select: { number: true } } },
      }),
      prisma.matchInterruption.findMany({
        where: { matchId, gameId: match.currentGameId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.player.findMany({ select: { id: true, name: true } }),
    ]);

    const playerMap = new Map(players.map((p) => [p.id, p.name]));

    const deliveryEvents = deliveries.map((d) => {
      const s = d.stateAfter as unknown as InningsState;
      let eventType = 'DELIVERY';
      if (d.isWicket) eventType = 'WICKET';
      else if (d.batterRuns === 6 && !d.extraType) eventType = 'SIX';
      else if (d.batterRuns === 4 && !d.extraType) eventType = 'FOUR';

      return {
        id: d.id,
        seq: Number(d.seq),
        innings: d.innings.number,
        over: d.over,
        ball: d.isLegal ? d.ball : 0,
        isLegal: d.isLegal,
        extraType: d.extraType,
        displayLabel: getDeliveryDisplayLabel({
          over: d.over,
          ball: d.ball,
          isLegal: d.isLegal,
          extraType: (d.extraType as ExtraType | null) ?? null,
        }),
        eventType,
        dismissalText:
          d.isWicket && d.dismissalType
            ? formatDismissalLine({
                playerOutName: d.dismissedPlayerId ? playerMap.get(d.dismissedPlayerId) ?? null : null,
                dismissalType: d.dismissalType,
                bowlerName: playerMap.get(d.bowlerId) ?? null,
                fielderName: d.fielderId ? playerMap.get(d.fielderId) ?? null : null,
                bowlerId: d.bowlerId,
                fielderId: d.fielderId,
              })
            : null,
        isBowlerWicket: d.isWicket && d.dismissalType ? isBowlerWicket(d.dismissalType as DismissalType) : null,
        score: `${s.runs}/${s.wickets} (${formatOvers(s.legalBalls)})`,
        playerName: playerMap.get(d.strikerId) ?? 'Batter',
        bowlerName: playerMap.get(d.bowlerId) ?? 'Bowler',
        description: d.commentary,
        timestamp: d.createdAt.toISOString(),
      };
    });

    const weatherEvents = interruptions.map((w) => ({
      id: w.id,
      seq: 0,
      innings: w.innings,
      over: 0,
      ball: 0,
      eventType: w.revisedTarget ? 'DLS_UPDATE' : 'RAIN_DELAY',
      score: w.revisedTarget ? `Target ${w.revisedTarget}` : 'Suspended',
      playerName: 'Weather',
      bowlerName: '',
      description: `${w.state.replace(/_/g, ' ')}: ${w.reason}`,
      timestamp: w.createdAt.toISOString(),
    }));

    let events = [...deliveryEvents, ...weatherEvents].sort((a, b) => {
      const timeDiff = Date.parse(b.timestamp) - Date.parse(a.timestamp);
      if (timeDiff !== 0) return timeDiff;
      return b.seq - a.seq;
    });

    if (eventTypeFilter && eventTypeFilter !== 'ALL') {
      events = events.filter((e) => e.eventType === eventTypeFilter);
    }

    res.status(200).json({ matchId, events });
  } catch (err) {
    next(err);
  }
});

timelineRouter.get('/:id/overs', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const deliveries = await prisma.delivery.findMany({
      where: { matchId, innings: { gameId: match.currentGameId } },
      orderBy: { seq: 'asc' },
      include: { innings: { select: { number: true } } },
    });

    const overMap = new Map<
      string,
      { innings: number; over: number; runs: number; wickets: number; balls: string[] }
    >();

    for (const d of deliveries) {
      const key = `${d.innings.number}-${d.over}`;
      const entry = overMap.get(key) ?? {
        innings: d.innings.number,
        over: d.over + 1,
        runs: 0,
        wickets: 0,
        balls: [],
      };
      entry.runs += d.totalRuns;
      if (d.isWicket) entry.wickets += 1;
      const label = d.isWicket ? 'W' : d.extraType ? `${d.totalRuns}${d.extraType}` : String(d.batterRuns);
      entry.balls.push(label);
      overMap.set(key, entry);
    }

    const overs = Array.from(overMap.values()).reverse();
    const turningPoints = overs
      .filter((o) => o.runs >= 16 || o.wickets >= 2)
      .slice(0, 5)
      .map((o) => ({
        innings: o.innings,
        over: o.over,
        reason:
          o.wickets >= 2
            ? `Innings ${o.innings}, Over ${o.over}: ${o.wickets} wickets fell (${o.runs} runs)`
            : `Innings ${o.innings}, Over ${o.over}: High-scoring ${o.runs}-run over`,
      }));

    res.status(200).json({ matchId, overs, turningPoints });
  } catch (err) {
    next(err);
  }
});

timelineRouter.get('/:id/players', async (req, res, next) => {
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
    const players = await prisma.player.findMany({
      where: teamIds.length === 2 ? { teamId: { in: teamIds } } : undefined,
      include: { team: { select: { id: true, name: true, shortName: true } } },
      orderBy: [{ teamId: 'asc' }, { jerseyNumber: 'asc' }],
    });

    res.status(200).json({ matchId, players });
  } catch (err) {
    next(err);
  }
});

timelineRouter.get('/:id/players/compare', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const p1Id = String(req.query.player1 || '');
    const p2Id = String(req.query.player2 || '');

    if (!p1Id || !p2Id) {
      throw new AppError(400, 'VALIDATION_ERROR', 'player1 and player2 query params are required');
    }

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match || !match.currentGameId) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const [p1, p2] = await Promise.all([
      prisma.player.findUnique({ where: { id: p1Id }, include: { team: true } }),
      prisma.player.findUnique({ where: { id: p2Id }, include: { team: true } }),
    ]);

    if (!p1 || !p2) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'One or both players not found');
    }

    const validTeams = new Set([match.team1Id, match.team2Id].filter(Boolean));
    if (validTeams.size === 2 && (!validTeams.has(p1.teamId) || !validTeams.has(p2.teamId))) {
      throw new AppError(400, 'PLAYER_NOT_IN_MATCH', 'Players must belong to the selected match');
    }

    const deliveries = await prisma.delivery.findMany({
      where: { matchId, innings: { gameId: match.currentGameId } },
      orderBy: { seq: 'asc' },
    });

    const computeMatchStats = (playerId: string) => {
      let batRuns = 0;
      let batBalls = 0;
      let fours = 0;
      let sixes = 0;
      let dotBallsBatted = 0;
      let isOut = false;

      let bowlLegalBalls = 0;
      let bowlRuns = 0;
      let bowlWickets = 0;
      let bowlDots = 0;

      for (const d of deliveries) {
        if (d.strikerId === playerId) {
          if (d.extraType !== 'WD') batBalls += 1;
          batRuns += d.batterRuns;
          if (d.batterRuns === 4 && !d.extraType) fours += 1;
          if (d.batterRuns === 6 && !d.extraType) sixes += 1;
          if (d.totalRuns === 0) dotBallsBatted += 1;
        }
        if (d.isWicket && d.dismissedPlayerId === playerId) {
          isOut = true;
        }
        if (d.bowlerId === playerId) {
          if (d.isLegal) bowlLegalBalls += 1;
          const charged =
            d.extraType === 'B' || d.extraType === 'LB'
              ? 0
              : d.extraType === 'NB' && d.batterRuns === 0
                ? 1
                : d.totalRuns;
          bowlRuns += charged;
          if (d.isWicket && d.dismissalType !== 'RUN_OUT') bowlWickets += 1;
          if (d.totalRuns === 0) bowlDots += 1;
        }
      }

      return {
        batting:
          batBalls > 0 || isOut
            ? {
                runs: batRuns,
                balls: batBalls,
                fours,
                sixes,
                strikeRate: batBalls > 0 ? Number(((batRuns / batBalls) * 100).toFixed(1)) : null,
                dotPct: batBalls > 0 ? Number(((dotBallsBatted / batBalls) * 100).toFixed(1)) : null,
                isOut,
              }
            : null,
        bowling:
          bowlLegalBalls > 0
            ? {
                overs: formatOvers(bowlLegalBalls),
                runsConceded: bowlRuns,
                wickets: bowlWickets,
                economy: Number(((bowlRuns * 6) / bowlLegalBalls).toFixed(2)),
                dotPct: Number(((bowlDots / bowlLegalBalls) * 100).toFixed(1)),
              }
            : null,
      };
    };

    const stats1 = computeMatchStats(p1.id);
    const stats2 = computeMatchStats(p2.id);

    let summary = `${p1.name} (${p1.team.shortName}) vs ${p2.name} (${p2.team.shortName}): `;
    if (stats1.batting && stats2.batting) {
      summary += `${p1.name} has ${stats1.batting.runs} (${stats1.batting.balls}) while ${p2.name} has ${stats2.batting.runs} (${stats2.batting.balls}) in this match.`;
    } else {
      summary += 'Live match statistics are still accumulating for one or both players.';
    }

    const aiPrompt = [
      'Compare these two cricket players using ONLY the JSON stats below. Do not invent any numbers.',
      `Player 1: ${p1.name} (${p1.team.name}), matchStats=${JSON.stringify(stats1)}`,
      `Player 2: ${p2.name} (${p2.team.name}), matchStats=${JSON.stringify(stats2)}`,
      'Write 2 concise sentences.',
    ].join('\n');

    const aiSummary = await aiService.generateText(aiPrompt, 'ask', 3000);
    if (aiSummary) summary = aiSummary;

    res.status(200).json({
      matchId,
      player1: { ...p1, matchStats: stats1 },
      player2: { ...p2, matchStats: stats2 },
      summary,
    });
  } catch (err) {
    next(err);
  }
});
