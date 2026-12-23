import { Router } from 'express';
import { formatOvers } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export const directoryRouter = Router();

directoryRouter.get('/players', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const teamId = String(req.query.team ?? '').trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const where = {
      ...(teamId ? { teamId } : {}),
      ...(q ? { name: { contains: q, mode: 'insensitive' as const } } : {}),
    };

    const [players, total] = await Promise.all([
      prisma.player.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ name: 'asc' }],
        include: { team: { select: { id: true, name: true, shortName: true, color: true } } },
      }),
      prisma.player.count({ where }),
    ]);

    res.status(200).json({
      dataSource: 'DEMO_SIMULATION',
      page,
      limit,
      total,
      players,
    });
  } catch (err) {
    next(err);
  }
});

directoryRouter.get('/players/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const player = await prisma.player.findUnique({
      where: { id },
      include: { team: { select: { id: true, name: true, shortName: true, color: true } } },
    });
    if (!player) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player not found');
    }

    const recentDeliveries = await prisma.delivery.findMany({
      where: {
        OR: [{ strikerId: id }, { bowlerId: id }],
      },
      orderBy: { createdAt: 'desc' },
      take: 240,
      select: {
        strikerId: true,
        bowlerId: true,
        batterRuns: true,
        totalRuns: true,
        extraType: true,
        isLegal: true,
        isWicket: true,
        dismissalType: true,
        dismissedPlayerId: true,
      },
    });

    let runs = 0;
    let balls = 0;
    let fours = 0;
    let sixes = 0;
    let bowlBalls = 0;
    let bowlRuns = 0;
    let wickets = 0;

    for (const d of recentDeliveries) {
      if (d.strikerId === id) {
        if (d.extraType !== 'WD') balls += 1;
        runs += d.batterRuns;
        if (d.batterRuns === 4 && !d.extraType) fours += 1;
        if (d.batterRuns === 6 && !d.extraType) sixes += 1;
      }
      if (d.bowlerId === id) {
        if (d.isLegal) bowlBalls += 1;
        const charged =
          d.extraType === 'B' || d.extraType === 'LB'
            ? 0
            : d.extraType === 'NB' && d.batterRuns === 0
              ? 1
              : d.totalRuns;
        bowlRuns += charged;
        if (d.isWicket && d.dismissalType !== 'RUN_OUT') wickets += 1;
      }
    }

    res.status(200).json({
      dataSource: 'DEMO_SIMULATION',
      player: {
        ...player,
        recentDemoStats: {
          batting: balls > 0 ? { runs, balls, fours, sixes, strikeRate: Number(((runs / balls) * 100).toFixed(1)) } : null,
          bowling:
            bowlBalls > 0
              ? {
                  overs: formatOvers(bowlBalls),
                  runsConceded: bowlRuns,
                  wickets,
                  economy: Number(((bowlRuns * 6) / bowlBalls).toFixed(2)),
                }
              : null,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

directoryRouter.get('/teams', async (_req, res, next) => {
  try {
    const teams = await prisma.team.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { players: true, coachingStaff: true } } },
    });
    res.status(200).json({
      dataSource: 'DEMO_SIMULATION',
      teams: teams.map((t) => ({
        id: t.id,
        name: t.name,
        shortName: t.shortName,
        color: t.color,
        playerCount: t._count.players,
        staffCount: t._count.coachingStaff,
      })),
    });
  } catch (err) {
    next(err);
  }
});

directoryRouter.get('/teams/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const team = await prisma.team.findUnique({
      where: { id },
      include: {
        players: { orderBy: { jerseyNumber: 'asc' } },
        coachingStaff: { orderBy: { role: 'asc' } },
      },
    });
    if (!team) {
      throw new AppError(404, 'TEAM_NOT_FOUND', 'Team not found');
    }

    const matches = await prisma.match.findMany({
      where: { OR: [{ team1Id: id }, { team2Id: id }] },
      orderBy: { id: 'asc' },
      select: { id: true, title: true, status: true, venue: true, seriesName: true },
    });

    res.status(200).json({
      dataSource: 'DEMO_SIMULATION',
      team,
      matches,
    });
  } catch (err) {
    next(err);
  }
});

directoryRouter.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 8));

    if (!q) {
      res.status(200).json({ query: q, players: [], teams: [], matches: [] });
      return;
    }

    const [players, teams, matches] = await Promise.all([
      prisma.player.findMany({
        where: { name: { contains: q, mode: 'insensitive' } },
        take: limit,
        include: { team: { select: { id: true, name: true, shortName: true, color: true } } },
        orderBy: { name: 'asc' },
      }),
      prisma.team.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { shortName: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: limit,
        orderBy: { name: 'asc' },
      }),
      prisma.match.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { venue: { contains: q, mode: 'insensitive' } },
            { seriesName: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: limit,
        select: { id: true, title: true, status: true, venue: true, seriesName: true },
      }),
    ]);

    res.status(200).json({
      query: q,
      dataSource: 'DEMO_SIMULATION',
      players,
      teams,
      matches,
    });
  } catch (err) {
    next(err);
  }
});
