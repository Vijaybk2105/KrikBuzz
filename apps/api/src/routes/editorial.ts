import { Router } from 'express';
import { prisma } from '../db/prisma.js';

export const editorialRouter = Router();

editorialRouter.get('/news', async (_req, res, next) => {
  try {
    const [demoMatches, allTeams, recaps] = await Promise.all([
      prisma.match.findMany({ where: { isDemo: true }, select: { team1Id: true, team2Id: true } }),
      prisma.team.findMany({ select: { id: true, name: true } }),
      prisma.postMatchPresentation.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          matchId: true,
          winnerName: true,
          margin: true,
          summary: true,
          playerOfMatchName: true,
          createdAt: true,
        },
      }),
    ]);

    const activeIds = new Set(demoMatches.flatMap((m) => [m.team1Id, m.team2Id].filter((x): x is string => Boolean(x))));
    const activeNames = new Set(allTeams.filter((t) => activeIds.size === 0 || activeIds.has(t.id)).map((t) => t.name));

    res.status(200).json({
      providerConfigured: false,
      note: 'No external licensed cricket news provider is configured. Below are auto-generated IPL 2025 simulation recaps only.',
      articles: [],
      demoRecaps: recaps
        .filter((r) => activeNames.size === 0 || activeNames.has(r.winnerName))
        .map((r) => ({
        id: r.id,
        matchId: r.matchId,
        title: `${r.winnerName} win by ${r.margin}`,
        excerpt: r.summary,
        source: 'KrikBuzz Demo Simulation',
        playerOfMatchName: r.playerOfMatchName,
        publishedAt: r.createdAt.toISOString(),
        isDemo: true,
      })),
    });
  } catch (err) {
    next(err);
  }
});

editorialRouter.get('/rankings', (req, res) => {
  const format = String(req.query.format ?? 'T20I').toUpperCase();
  const category = String(req.query.category ?? 'batting').toLowerCase();

  res.status(200).json({
    providerConfigured: false,
    format,
    category,
    source: null,
    lastUpdated: null,
    note: 'Official cricket rankings are not configured. KrikBuzz never fabricates official ICC rankings.',
    rankings: [],
  });
});
