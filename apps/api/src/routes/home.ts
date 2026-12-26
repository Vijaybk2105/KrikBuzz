import { Router } from 'express';
import { formatOvers } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';

export const homeRouter = Router();

homeRouter.get('/', async (_req, res, next) => {
  try {
    const [matches, activeInterruptions, recentPresentations, teams] = await Promise.all([
      prisma.match.findMany({
        where: { isDemo: true },
        orderBy: { id: 'asc' },
        take: 2,
        include: {
          games: {
            orderBy: { cycle: 'desc' },
            take: 1,
            include: {
              innings: {
                orderBy: { number: 'asc' },
                include: {
                  battingTeam: { select: { id: true, name: true, shortName: true, color: true } },
                  bowlingTeam: { select: { id: true, name: true, shortName: true, color: true } },
                },
              },
            },
          },
        },
      }),
      prisma.matchInterruption.findMany({
        where: { isActive: true },
        select: { matchId: true, state: true, reason: true, revisedTarget: true },
      }),
      prisma.postMatchPresentation.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          matchId: true,
          gameId: true,
          winnerName: true,
          margin: true,
          playerOfMatchName: true,
          summary: true,
          createdAt: true,
        },
      }),
      prisma.team.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          shortName: true,
          color: true,
          _count: { select: { players: true } },
        },
      }),
    ]);

    const interruptionByMatch = new Map(activeInterruptions.map((i) => [i.matchId, i]));

    const liveMatches = matches.map((m) => {
      const game = m.games[0];
      const innings = game?.innings ?? [];
      const currentInn = innings[innings.length - 1];
      const intr = interruptionByMatch.get(m.id);

      const effectiveStatus = intr
        ? intr.state === 'MATCH_ABANDONED'
          ? 'ABANDONED'
          : 'RAIN_DELAY'
        : m.status;

      return {
        id: m.id,
        title: m.title,
        status: effectiveStatus,
        format: 'T20' as const,
        category: 'FRANCHISE' as const,
        isDemo: true,
        seriesName: m.seriesName,
        venue: m.venue,
        currentInnings: currentInn?.number ?? 1,
        teams: currentInn ? [currentInn.battingTeam, currentInn.bowlingTeam] : [],
        inningsSummary: innings.map((inn) => ({
          number: inn.number,
          battingTeam: inn.battingTeam,
          bowlingTeam: inn.bowlingTeam,
          runs: inn.runs,
          wickets: inn.wickets,
          overs: formatOvers(inn.legalBalls),
          target: inn.target,
        })),
        score: currentInn
          ? {
              runs: currentInn.runs,
              wickets: currentInn.wickets,
              overs: formatOvers(currentInn.legalBalls),
              target: currentInn.target,
            }
          : null,
        interruption: intr
          ? {
              state: intr.state,
              reason: intr.reason,
              revisedTarget: intr.revisedTarget,
            }
          : null,
        lastSeq: Number(m.lastSeq),
      };
    });

    const activeTeamIds = new Set(
      matches.flatMap((m) => [m.team1Id, m.team2Id].filter((x): x is string => Boolean(x))),
    );
    const activeTeamNames = new Set(
      teams
        .filter((t) => activeTeamIds.size === 0 || activeTeamIds.has(t.id))
        .map((t) => t.name),
    );

    const recentResults = recentPresentations
      .filter((p) => activeTeamNames.size === 0 || activeTeamNames.has(p.winnerName))
      .map((p) => ({
        id: p.id,
        matchId: p.matchId,
        gameId: p.gameId,
        format: 'T20' as const,
        isDemo: true,
        winnerName: p.winnerName,
        margin: p.margin,
        playerOfMatchName: p.playerOfMatchName,
        summary: p.summary,
        completedAt: p.createdAt.toISOString(),
      }));

    const featuredTeams = teams
      .filter((t) => activeTeamIds.size === 0 || activeTeamIds.has(t.id))
      .map((t) => ({
        id: t.id,
        name: t.name,
        shortName: t.shortName,
        color: t.color,
        playerCount: t._count.players,
        matchId:
          matches.find((m) => m.team1Id === t.id || m.team2Id === t.id)?.id ?? matches[0]?.id ?? 'demo',
      }));

    res.status(200).json({
      dataSource: 'IPL_2025_SIMULATION',
      lastUpdated: new Date().toISOString(),
      liveMatches,
      upcomingMatches: [],
      recentResults,
      featuredTeams,
    });
  } catch (err) {
    next(err);
  }
});
