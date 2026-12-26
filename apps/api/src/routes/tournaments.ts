import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export const tournamentsRouter = Router();

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

tournamentsRouter.get('/tournaments', async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({ orderBy: { id: 'asc' } });
    const seen = new Map<string, { id: string; name: string; format: 'T20'; isDemo: boolean; matchCount: number }>();

    for (const m of matches) {
      const id = slugify(m.seriesName);
      const existing = seen.get(id);
      if (existing) existing.matchCount += 1;
      else seen.set(id, { id, name: m.seriesName, format: 'T20', isDemo: m.isDemo, matchCount: 1 });
    }

    res.status(200).json({
      dataSource: 'IPL_2025_SIMULATION',
      tournaments: Array.from(seen.values()),
    });
  } catch (err) {
    next(err);
  }
});

tournamentsRouter.get('/tournaments/:id/standings', async (req, res, next) => {
  try {
    const targetSlug = String(req.params.id).toLowerCase();
    const matches = await prisma.match.findMany({
      include: {
        games: {
          where: { status: { in: ['COMPLETED', 'ABANDONED'] } },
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
    });

    const tournamentMatches = matches.filter((m) => slugify(m.seriesName) === targetSlug);
    if (tournamentMatches.length === 0) {
      throw new AppError(404, 'TOURNAMENT_NOT_FOUND', 'Tournament not found');
    }

    const teamIds = Array.from(
      new Set(
        tournamentMatches.flatMap((m) => [m.team1Id, m.team2Id].filter((x): x is string => Boolean(x))),
      ),
    );
    const teams = await prisma.team.findMany({
      where: teamIds.length > 0 ? { id: { in: teamIds } } : undefined,
      select: { id: true, name: true, shortName: true, color: true },
      orderBy: { name: 'asc' },
    });

    interface Row {
      teamId: string;
      name: string;
      shortName: string;
      color: string;
      played: number;
      won: number;
      lost: number;
      tied: number;
      noResult: number;
      points: number;
      runsFor: number;
      ballsFor: number;
      runsAgainst: number;
      ballsAgainst: number;
    }

    const rows = new Map<string, Row>();
    for (const t of teams) {
      rows.set(t.id, {
        teamId: t.id,
        name: t.name,
        shortName: t.shortName,
        color: t.color,
        played: 0,
        won: 0,
        lost: 0,
        tied: 0,
        noResult: 0,
        points: 0,
        runsFor: 0,
        ballsFor: 0,
        runsAgainst: 0,
        ballsAgainst: 0,
      });
    }

    for (const m of tournamentMatches) {
      for (const g of m.games) {
        if (g.status === 'ABANDONED') {
          const r1 = m.team1Id ? rows.get(m.team1Id) : undefined;
          const r2 = m.team2Id ? rows.get(m.team2Id) : undefined;
          if (r1) {
            r1.played += 1;
            r1.noResult += 1;
            r1.points += 1;
          }
          if (r2) {
            r2.played += 1;
            r2.noResult += 1;
            r2.points += 1;
          }
          continue;
        }

        if (g.innings.length < 2) continue;
        const inn1 = g.innings[0]!;
        const inn2 = g.innings[1]!;
        const t1 = rows.get(inn1.battingTeamId);
        const t2 = rows.get(inn2.battingTeamId);
        if (!t1 || !t2) continue;

        t1.played += 1;
        t2.played += 1;
        // Full 20 overs (120 balls) if all out when computing NRR
        const b1 = inn1.wickets >= 10 ? 120 : Math.max(1, inn1.legalBalls);
        const b2 = inn2.wickets >= 10 ? 120 : Math.max(1, inn2.legalBalls);

        t1.runsFor += inn1.runs;
        t1.ballsFor += b1;
        t1.runsAgainst += inn2.runs;
        t1.ballsAgainst += b2;

        t2.runsFor += inn2.runs;
        t2.ballsFor += b2;
        t2.runsAgainst += inn1.runs;
        t2.ballsAgainst += b1;

        if (inn2.runs >= (inn2.target ?? inn1.runs + 1)) {
          t2.won += 1;
          t2.points += 2;
          t1.lost += 1;
        } else if (inn1.runs > inn2.runs) {
          t1.won += 1;
          t1.points += 2;
          t2.lost += 1;
        } else {
          t1.tied += 1;
          t2.tied += 1;
          t1.points += 1;
          t2.points += 1;
        }
      }
    }

    const standings = Array.from(rows.values())
      .map((r) => {
        const oversFor = r.ballsFor / 6;
        const oversAgainst = r.ballsAgainst / 6;
        const nrr =
          oversFor > 0 && oversAgainst > 0
            ? Number((r.runsFor / oversFor - r.runsAgainst / oversAgainst).toFixed(3))
            : 0;
        return {
          teamId: r.teamId,
          name: r.name,
          shortName: r.shortName,
          color: r.color,
          played: r.played,
          won: r.won,
          lost: r.lost,
          tied: r.tied,
          noResult: r.noResult,
          points: r.points,
          nrr,
        };
      })
      .sort((a, b) => b.points - a.points || b.nrr - a.nrr || a.name.localeCompare(b.name))
      .map((row, idx) => ({ position: idx + 1, ...row }));

    res.status(200).json({
      dataSource: 'IPL_2025_SIMULATION',
      tournament: {
        id: targetSlug,
        name: tournamentMatches[0]!.seriesName,
        format: 'T20',
        isDemo: tournamentMatches[0]!.isDemo,
      },
      standings,
    });
  } catch (err) {
    next(err);
  }
});
