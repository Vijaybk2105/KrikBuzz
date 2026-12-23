import { Router } from 'express';
import { prisma } from '../db/prisma.js';

export const editorialRouter = Router();

editorialRouter.get('/news', async (_req, res, next) => {
  try {
    const recaps = await prisma.postMatchPresentation.findMany({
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
    });

    res.status(200).json({
      providerConfigured: false,
      note: 'No external licensed cricket news provider is configured. Below are auto-generated demo match recaps only.',
      articles: [],
      demoRecaps: recaps.map((r) => ({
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
