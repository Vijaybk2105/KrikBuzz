import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { simulator } from '../services/simulator.js';
import { eventBus } from '../events/eventBus.js';
import { aiService } from '../services/ai.js';
import { logger } from '../config/logger.js';

export const adminRouter = Router();

const IPL_SHORT_NAMES = ['RCB', 'CSK', 'MI', 'KKR'];
const IPL_TEAM_NAMES = new Set([
  'Royal Challengers Bengaluru',
  'Chennai Super Kings',
  'Mumbai Indians',
  'Kolkata Knight Riders',
  'Match Tied',
]);

// Every /api/admin route requires a valid JWT and ADMIN role.
adminRouter.use(requireAuth, requireRole('ADMIN'));

async function writeAuditLog(
  actor: { id: string; email: string } | undefined,
  action: string,
  targetType: string,
  targetId?: string | null,
  details?: Record<string, unknown>,
) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        actorId: actor?.id ?? null,
        actorEmail: actor?.email ?? null,
        action,
        targetType,
        targetId: targetId ?? null,
        details: (details ?? undefined) as object | undefined,
      },
    });
  } catch (err) {
    logger.warn({ err, action, targetType, targetId }, 'Failed to persist admin audit log');
  }
}

adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const [
      usersCount,
      adminCount,
      matches,
      totalDeliveries,
      chatMessagesCount,
      predictionsCount,
      presentationsCount,
      subscriptionsCount,
      recentAudit,
      recentUsers,
      recentPresentations,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'ADMIN' } }),
      prisma.match.findMany({
        select: { id: true, title: true, status: true, lastSeq: true, isDemo: true },
        orderBy: { id: 'asc' },
      }),
      prisma.delivery.count(),
      prisma.chatMessage.count(),
      prisma.prediction.count(),
      prisma.postMatchPresentation.count(),
      prisma.userSubscription.count({ where: { status: 'ACTIVE', planCode: { not: 'FREE' } } }),
      prisma.adminAuditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 12 }),
      prisma.user.findMany({
        select: { id: true, name: true, role: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.postMatchPresentation.findMany({
        select: { id: true, matchId: true, gameId: true, winnerName: true, margin: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
    ]);

    const simStatuses = simulator.getAllStatuses();
    const liveMatchesCount = matches.filter(
      (m) => m.status === 'LIVE' || simStatuses[m.id]?.running,
    ).length;
    const completedMatchesCount = matches.filter((m) => m.status === 'COMPLETED').length;

    const activity = [
      ...recentAudit.map((a) => ({
        id: `audit-${a.id}`,
        type: 'ADMIN_ACTION',
        title: a.action,
        detail: `${a.targetType}${a.targetId ? `:${a.targetId}` : ''}${a.actorEmail ? ` by ${a.actorEmail}` : ''}`,
        timestamp: a.createdAt.toISOString(),
      })),
      ...recentUsers.map((u) => ({
        id: `user-${u.id}`,
        type: 'USER_SIGNUP',
        title: `New user registered`,
        detail: `${u.name} (${u.role})`,
        timestamp: u.createdAt.toISOString(),
      })),
      ...recentPresentations
        .filter((p) => IPL_TEAM_NAMES.has(p.winnerName))
        .map((p) => ({
          id: `pres-${p.id}`,
          type: 'PRESENTATION',
          title: `Post-match presentation generated`,
          detail: `${p.matchId}: ${p.winnerName} (${p.margin})`,
          timestamp: p.createdAt.toISOString(),
        })),
    ]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 15);

    res.json({
      kpis: {
        usersCount,
        adminCount,
        matchesCount: matches.length,
        liveMatchesCount,
        completedMatchesCount,
        totalDeliveries,
        chatMessagesCount,
        predictionsCount,
        presentationsCount,
        proSubscriptionsCount: subscriptionsCount,
      },
      health: {
        api: 'up',
        db: 'up',
        redis: eventBus.getStatus(),
        simulators: simStatuses,
      },
      ai: aiService.getStats(),
      recentActivity: activity,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/matches', async (_req, res, next) => {
  try {
    const matches = await prisma.match.findMany({
      orderBy: { id: 'asc' },
    });
    const teams = await prisma.team.findMany({
      select: { id: true, name: true, shortName: true, color: true },
    });
    const teamMap = new Map(teams.map((t) => [t.id, t]));
    const simStatuses = simulator.getAllStatuses();

    const detailed = await Promise.all(
      matches.map(async (m) => {
        const [latestGame, activeInterruption] = await Promise.all([
          m.currentGameId
            ? prisma.game.findUnique({
                where: { id: m.currentGameId },
                include: {
                  innings: {
                    orderBy: { number: 'asc' },
                    select: {
                      id: true,
                      number: true,
                      battingTeamId: true,
                      bowlingTeamId: true,
                      runs: true,
                      wickets: true,
                      legalBalls: true,
                      target: true,
                    },
                  },
                },
              })
            : Promise.resolve(null),
          prisma.matchInterruption.findFirst({
            where: { matchId: m.id, isActive: true },
            orderBy: { createdAt: 'desc' },
          }),
        ]);

        const sim = simStatuses[m.id] ?? {
          running: false,
          degraded: false,
          lastSeq: Number(m.lastSeq),
          lastBallAt: null,
        };

        return {
          id: m.id,
          title: m.title,
          status: m.status,
          seriesName: m.seriesName,
          venue: m.venue,
          isDemo: m.isDemo,
          lastSeq: Number(m.lastSeq),
          team1: m.team1Id ? teamMap.get(m.team1Id) ?? null : null,
          team2: m.team2Id ? teamMap.get(m.team2Id) ?? null : null,
          simulator: sim,
          currentGame: latestGame
            ? {
                id: latestGame.id,
                cycle: latestGame.cycle,
                status: latestGame.status,
                result: latestGame.result,
                startedAt: latestGame.startedAt.toISOString(),
                innings: latestGame.innings.map((inn) => ({
                  ...inn,
                  battingTeamName: teamMap.get(inn.battingTeamId)?.name ?? 'Unknown',
                  battingShortName: teamMap.get(inn.battingTeamId)?.shortName ?? 'TBD',
                })),
              }
            : null,
          activeInterruption: activeInterruption
            ? {
                id: activeInterruption.id,
                state: activeInterruption.state,
                reason: activeInterruption.reason,
                weatherInfo: activeInterruption.weatherInfo,
                oversLost: activeInterruption.oversLost,
                revisedTarget: activeInterruption.revisedTarget,
              }
            : null,
        };
      }),
    );

    res.json({ matches: detailed });
  } catch (err) {
    next(err);
  }
});

const controlSchema = z.object({
  action: z.enum(['start', 'stop', 'reset']),
});

adminRouter.post('/matches/:id/control', async (req, res, next) => {
  try {
    const parsed = controlSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_ACTION', 'Action must be start, stop, or reset');
    }

    const matchId = req.params.id!;
    const existing = await prisma.match.findUnique({ where: { id: matchId }, select: { id: true } });
    if (!existing) {
      throw new AppError(404, 'MATCH_NOT_FOUND', `Match ${matchId} not found`);
    }

    const sim = simulator.get(matchId);
    const { action } = parsed.data;
    if (action === 'start') {
      await sim.start();
    } else if (action === 'stop') {
      await sim.stop();
    } else {
      await sim.reset();
    }

    const status = sim.getStatus();
    await writeAuditLog(req.user, `SIMULATOR_${action.toUpperCase()}`, 'match', matchId, {
      running: status.running,
      lastSeq: status.lastSeq,
    });

    res.json({ matchId, action, simulator: status });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/matches/stop-all', async (req, res, next) => {
  try {
    await simulator.stop();
    const statuses = simulator.getAllStatuses();
    const matchIds = Object.keys(statuses);

    await writeAuditLog(req.user, 'EMERGENCY_STOP_ALL_SIMULATIONS', 'system', 'simulators', {
      matchIds,
      stoppedAt: new Date().toISOString(),
    });

    res.json({
      status: 'stopped',
      matchIds,
      simulators: statuses,
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/teams', async (_req, res, next) => {
  try {
    const teams = await prisma.team.findMany({
      where: { shortName: { in: IPL_SHORT_NAMES } },
      include: {
        players: { orderBy: [{ jerseyNumber: 'asc' }, { name: 'asc' }] },
        coachingStaff: { orderBy: { name: 'asc' } },
      },
      orderBy: { name: 'asc' },
    });

    res.json({ teams });
  } catch (err) {
    next(err);
  }
});

const playerPatchSchema = z.object({
  jerseyNumber: z.number().int().min(0).max(999).optional(),
  role: z.enum(['BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER']).optional(),
  battingRating: z.number().int().min(1).max(100).optional(),
  bowlingRating: z.number().int().min(1).max(100).optional(),
  isCaptain: z.boolean().optional(),
  isViceCaptain: z.boolean().optional(),
  isWicketkeeper: z.boolean().optional(),
  isSubstitute: z.boolean().optional(),
});

adminRouter.patch('/players/:id', async (req, res, next) => {
  try {
    const parsed = playerPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_PAYLOAD', 'Invalid player update fields');
    }

    const playerId = req.params.id!;
    const player = await prisma.player.findUnique({ where: { id: playerId } });
    if (!player) {
      throw new AppError(404, 'PLAYER_NOT_FOUND', 'Player not found');
    }

    if (
      parsed.data.jerseyNumber !== undefined &&
      parsed.data.jerseyNumber !== player.jerseyNumber
    ) {
      const conflict = await prisma.player.findFirst({
        where: {
          teamId: player.teamId,
          jerseyNumber: parsed.data.jerseyNumber,
          NOT: { id: player.id },
        },
        select: { id: true, name: true },
      });
      if (conflict) {
        throw new AppError(
          409,
          'DUPLICATE_JERSEY',
          `Jersey #${parsed.data.jerseyNumber} is already assigned to ${conflict.name}`,
        );
      }
    }

    const updated = await prisma.player.update({
      where: { id: playerId },
      data: parsed.data,
    });

    await writeAuditLog(req.user, 'PLAYER_UPDATED', 'player', playerId, {
      playerName: updated.name,
      fields: Object.keys(parsed.data),
    });

    res.json({ player: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/presentations', async (_req, res, next) => {
  try {
    const rows = await prisma.postMatchPresentation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    const presentations = rows
      .filter((p) => IPL_TEAM_NAMES.has(p.winnerName))
      .map((p) => ({
        ...p,
        createdAt: p.createdAt.toISOString(),
      }));

    res.json({ presentations });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/ai', (_req, res) => {
  res.json({ ai: aiService.getStats() });
});

const aiPatchSchema = z.object({
  enabled: z.boolean().optional(),
  rpmLimit: z.number().int().min(0).max(1000).optional(),
  rpdLimit: z.number().int().min(0).max(100_000).optional(),
  features: z
    .object({
      commentary: z.boolean().optional(),
      overSummary: z.boolean().optional(),
      ask: z.boolean().optional(),
      moderation: z.boolean().optional(),
    })
    .optional(),
});

adminRouter.patch('/ai', async (req, res, next) => {
  try {
    const parsed = aiPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_PAYLOAD', 'Invalid AI configuration update');
    }

    const ai = aiService.updateConfig(parsed.data);
    await writeAuditLog(req.user, 'AI_CONFIG_UPDATED', 'ai', 'gemini', {
      enabled: ai.enabled,
      rpmLimit: ai.rpmLimit,
      rpdLimit: ai.rpdLimit,
      features: ai.features,
    });

    res.json({ ai });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/users', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const roleFilter =
      req.query.role === 'ADMIN' || req.query.role === 'FAN' ? req.query.role : undefined;

    const users = await prisma.user.findMany({
      where: {
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(search
          ? {
              OR: [
                { email: { contains: search, mode: 'insensitive' } },
                { name: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({
      users: users.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

const rolePatchSchema = z.object({
  role: z.enum(['FAN', 'ADMIN']),
});

adminRouter.patch('/users/:id/role', async (req, res, next) => {
  try {
    const parsed = rolePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_ROLE', 'Role must be FAN or ADMIN');
    }

    const userId = req.params.id!;
    if (req.user?.id === userId && parsed.data.role !== 'ADMIN') {
      throw new AppError(400, 'CANNOT_DEMOTE_SELF', 'You cannot remove your own ADMIN role');
    }

    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
    });
    if (!existing) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role: parsed.data.role },
      select: { id: true, email: true, name: true, role: true, createdAt: true },
    });

    await writeAuditLog(req.user, 'USER_ROLE_CHANGED', 'user', userId, {
      email: updated.email,
      from: existing.role,
      to: updated.role,
    });

    res.json({
      user: {
        ...updated,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/health', async (_req, res) => {
  let dbStatus: 'up' | 'down' = 'up';
  let dbLatencyMs: number | null = null;
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - started;
  } catch {
    dbStatus = 'down';
  }

  const mem = process.memoryUsage();
  res.json({
    api: 'up',
    uptimeSec: Math.floor(process.uptime()),
    nodeVersion: process.version,
    memory: {
      rssMb: Math.round(mem.rss / 1024 / 1024),
      heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
      heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
    },
    db: { status: dbStatus, latencyMs: dbLatencyMs },
    redis: eventBus.getStatus(),
    simulators: simulator.getAllStatuses(),
    ai: {
      configured: aiService.getStats().configured,
      enabled: aiService.getStats().enabled,
      circuitOpen: aiService.getStats().circuitOpen,
    },
    checkedAt: new Date().toISOString(),
  });
});

adminRouter.get('/audit-logs', async (_req, res, next) => {
  try {
    const logs = await prisma.adminAuditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({
      logs: logs.map((l) => ({
        ...l,
        createdAt: l.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings', async (_req, res, next) => {
  try {
    const rows = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    const settings: Record<string, unknown> = {
      maintenanceMode: false,
      publicRegistrationEnabled: true,
      aiFallbackMessage: 'Deterministic commentary active when AI quota is unavailable.',
    };
    for (const r of rows) {
      settings[r.key] = r.value;
    }
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});

const settingsPatchSchema = z.object({
  maintenanceMode: z.boolean().optional(),
  publicRegistrationEnabled: z.boolean().optional(),
  aiFallbackMessage: z.string().min(1).max(240).optional(),
});

adminRouter.patch('/settings', async (req, res, next) => {
  try {
    const parsed = settingsPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'INVALID_SETTINGS', 'Invalid system settings payload');
    }

    const entries = Object.entries(parsed.data).filter(([, v]) => v !== undefined);
    for (const [key, value] of entries) {
      await prisma.systemSetting.upsert({
        where: { key },
        create: { key, value: value as unknown as object, updatedBy: req.user?.email ?? null },
        update: { value: value as unknown as object, updatedBy: req.user?.email ?? null },
      });
    }

    await writeAuditLog(req.user, 'SYSTEM_SETTINGS_UPDATED', 'system', 'settings', {
      keys: entries.map(([k]) => k),
    });

    const rows = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    const settings: Record<string, unknown> = {
      maintenanceMode: false,
      publicRegistrationEnabled: true,
      aiFallbackMessage: 'Deterministic commentary active when AI quota is unavailable.',
    };
    for (const r of rows) {
      settings[r.key] = r.value;
    }
    res.json({ settings });
  } catch (err) {
    next(err);
  }
});
