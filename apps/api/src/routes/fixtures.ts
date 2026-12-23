import { Router } from 'express';
import { formatOvers, type InningsState } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export const fixturesRouter = Router();

function slugifySeries(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

fixturesRouter.get('/fixtures', async (req, res, next) => {
  try {
    const statusFilter = String(req.query.status ?? 'ALL').toUpperCase();
    const formatFilter = String(req.query.format ?? 'ALL').toUpperCase();
    const teamFilter = String(req.query.team ?? '').trim().toLowerCase();
    const seriesFilter = String(req.query.series ?? '').trim().toLowerCase();

    const [matches, activeInterruptions, teams] = await Promise.all([
      prisma.match.findMany({
        orderBy: { id: 'asc' },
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
        select: { matchId: true, state: true },
      }),
      prisma.team.findMany({
        select: { id: true, name: true, shortName: true, color: true },
      }),
    ]);

    const intrByMatch = new Map(activeInterruptions.map((i) => [i.matchId, i]));
    const teamById = new Map(teams.map((t) => [t.id, t]));

    let fixtures = matches.map((m) => {
      const game = m.games[0];
      const innings = game?.innings ?? [];
      const currentInn = innings[innings.length - 1];
      const intr = intrByMatch.get(m.id);
      const t1 = m.team1Id ? teamById.get(m.team1Id) : currentInn?.battingTeam;
      const t2 = m.team2Id ? teamById.get(m.team2Id) : currentInn?.bowlingTeam;

      const effectiveStatus = intr
        ? intr.state === 'MATCH_ABANDONED'
          ? 'ABANDONED'
          : 'RAIN_DELAY'
        : m.status.toUpperCase();

      return {
        id: m.id,
        title: m.title,
        status: effectiveStatus,
        format: 'T20' as const,
        isDemo: m.isDemo,
        seriesId: slugifySeries(m.seriesName),
        seriesName: m.seriesName,
        venue: m.venue,
        startedAt: game?.startedAt ? game.startedAt.toISOString() : null,
        teams: [t1, t2].filter(Boolean),
        score: currentInn
          ? {
              runs: currentInn.runs,
              wickets: currentInn.wickets,
              overs: formatOvers(currentInn.legalBalls),
              target: currentInn.target,
            }
          : null,
      };
    });

    if (statusFilter !== 'ALL') {
      fixtures = fixtures.filter((f) =>
        statusFilter === 'LIVE'
          ? f.status === 'LIVE' || f.status === 'RAIN_DELAY'
          : f.status === statusFilter,
      );
    }
    if (formatFilter !== 'ALL') {
      fixtures = fixtures.filter((f) => f.format === formatFilter);
    }
    if (teamFilter) {
      fixtures = fixtures.filter((f) =>
        f.teams.some(
          (t) =>
            t &&
            (t.id.toLowerCase() === teamFilter ||
              t.name.toLowerCase().includes(teamFilter) ||
              t.shortName.toLowerCase() === teamFilter),
        ),
      );
    }
    if (seriesFilter) {
      fixtures = fixtures.filter(
        (f) => f.seriesId === seriesFilter || f.seriesName.toLowerCase().includes(seriesFilter),
      );
    }

    res.status(200).json({
      dataSource: 'DEMO_SIMULATION',
      lastUpdated: new Date().toISOString(),
      fixtures,
    });
  } catch (err) {
    next(err);
  }
});

fixturesRouter.get('/series', async (_req, res, next) => {
  try {
    const [matches, teams] = await Promise.all([
      prisma.match.findMany({ orderBy: { id: 'asc' } }),
      prisma.team.findMany({ select: { id: true, name: true, shortName: true, color: true } }),
    ]);
    const teamById = new Map(teams.map((t) => [t.id, t]));

    const grouped = new Map<
      string,
      {
        id: string;
        name: string;
        format: 'T20';
        isDemo: boolean;
        status: string;
        matchIds: string[];
        teamIds: Set<string>;
      }
    >();

    for (const m of matches) {
      const slug = slugifySeries(m.seriesName);
      let entry = grouped.get(slug);
      if (!entry) {
        entry = {
          id: slug,
          name: m.seriesName,
          format: 'T20',
          isDemo: m.isDemo,
          status: m.status,
          matchIds: [],
          teamIds: new Set<string>(),
        };
        grouped.set(slug, entry);
      }
      entry.matchIds.push(m.id);
      if (m.team1Id) entry.teamIds.add(m.team1Id);
      if (m.team2Id) entry.teamIds.add(m.team2Id);
    }

    res.status(200).json({
      dataSource: 'DEMO_SIMULATION',
      series: Array.from(grouped.values()).map((s) => ({
        id: s.id,
        name: s.name,
        format: s.format,
        isDemo: s.isDemo,
        status: s.status,
        matchCount: s.matchIds.length,
        teams: Array.from(s.teamIds)
          .map((id) => teamById.get(id))
          .filter(Boolean),
      })),
    });
  } catch (err) {
    next(err);
  }
});

fixturesRouter.get('/series/:id', async (req, res, next) => {
  try {
    const targetSlug = String(req.params.id).toLowerCase();
    const matches = await prisma.match.findMany({
      orderBy: { id: 'asc' },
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
                deliveries: { orderBy: { seq: 'desc' }, take: 1, select: { stateAfter: true } },
              },
            },
          },
        },
      },
    });

    const seriesMatches = matches.filter((m) => slugifySeries(m.seriesName) === targetSlug);
    if (seriesMatches.length === 0) {
      throw new AppError(404, 'SERIES_NOT_FOUND', 'Series not found');
    }

    const matchIds = seriesMatches.map((m) => m.id);
    const teamIds = Array.from(
      new Set(
        seriesMatches.flatMap((m) => [m.team1Id, m.team2Id].filter((x): x is string => Boolean(x))),
      ),
    );

    const [teams, recentResults] = await Promise.all([
      prisma.team.findMany({
        where: teamIds.length > 0 ? { id: { in: teamIds } } : undefined,
        select: { id: true, name: true, shortName: true, color: true, _count: { select: { players: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.postMatchPresentation.findMany({
        where: { matchId: { in: matchIds } },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    const batterTotals = new Map<string, { id: string; name: string; runs: number; balls: number }>();
    const bowlerTotals = new Map<string, { id: string; name: string; wickets: number; runsConceded: number }>();

    for (const m of seriesMatches) {
      const innings = m.games[0]?.innings ?? [];
      for (const inn of innings) {
        const state = inn.deliveries[0]?.stateAfter as unknown as InningsState | undefined;
        if (!state) continue;
        for (const b of Object.values(state.batters ?? {})) {
          if (b.balls === 0 && b.runs === 0) continue;
          const prev = batterTotals.get(b.id) ?? { id: b.id, name: b.name, runs: 0, balls: 0 };
          prev.runs += b.runs;
          prev.balls += b.balls;
          batterTotals.set(b.id, prev);
        }
        for (const bw of Object.values(state.bowlers ?? {})) {
          if (bw.legalBalls === 0) continue;
          const prev = bowlerTotals.get(bw.id) ?? { id: bw.id, name: bw.name, wickets: 0, runsConceded: 0 };
          prev.wickets += bw.wickets;
          prev.runsConceded += bw.runsConceded;
          bowlerTotals.set(bw.id, prev);
        }
      }
    }

    const topRunScorers = Array.from(batterTotals.values())
      .sort((a, b) => b.runs - a.runs)
      .slice(0, 5);
    const topWicketTakers = Array.from(bowlerTotals.values())
      .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
      .slice(0, 5);

    res.status(200).json({
      dataSource: 'DEMO_SIMULATION',
      series: {
        id: targetSlug,
        name: seriesMatches[0]!.seriesName,
        format: 'T20',
        isDemo: seriesMatches[0]!.isDemo,
        status: 'LIVE',
      },
      teams: teams.map((t) => ({
        id: t.id,
        name: t.name,
        shortName: t.shortName,
        color: t.color,
        playerCount: t._count.players,
      })),
      matches: seriesMatches.map((m) => {
        const inn = m.games[0]?.innings[m.games[0].innings.length - 1];
        return {
          id: m.id,
          title: m.title,
          status: m.status,
          venue: m.venue,
          score: inn
            ? { runs: inn.runs, wickets: inn.wickets, overs: formatOvers(inn.legalBalls), target: inn.target }
            : null,
        };
      }),
      recentResults: recentResults.map((r) => ({
        id: r.id,
        matchId: r.matchId,
        winnerName: r.winnerName,
        margin: r.margin,
        playerOfMatchName: r.playerOfMatchName,
        summary: r.summary,
        completedAt: r.createdAt.toISOString(),
      })),
      topRunScorers,
      topWicketTakers,
    });
  } catch (err) {
    next(err);
  }
});
