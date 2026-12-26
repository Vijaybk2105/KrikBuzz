import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { ChatMessageInputSchema } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { isChatMessageAllowed } from '../services/moderation.js';
import { eventBus } from '../events/eventBus.js';

export const chatRouter = Router();

const chatLimiter = rateLimit({
  windowMs: 10 * 1000,
  max: 5,
  keyGenerator: (req) => req.user?.id ?? req.ip ?? 'anon',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.setHeader('Retry-After', '10');
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message: 'You are sending messages too fast. Please wait.' },
    });
  },
});

chatRouter.post('/:id/chat', requireAuth, requireRole('FAN', 'ADMIN'), chatLimiter, async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const { message } = ChatMessageInputSchema.parse(req.body);

    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(404, 'MATCH_NOT_FOUND', 'Match not found');
    }

    const allowed = await isChatMessageAllowed(message);
    if (!allowed) {
      throw new AppError(422, 'ABUSIVE_MESSAGE', 'Message violates community guidelines');
    }

    const saved = await prisma.chatMessage.create({
      data: {
        matchId,
        userId: req.user!.id,
        body: message,
      },
    });

    const payload = {
      id: saved.id,
      userName: req.user!.name,
      body: saved.body,
      createdAt: saved.createdAt.toISOString(),
    };

    eventBus.publish({ type: 'chat', matchId, payload });
    res.status(201).json({ message: payload });
  } catch (err) {
    next(err);
  }
});

chatRouter.get('/:id/chat', async (req, res, next) => {
  try {
    const matchId = String(req.params.id);
    const messages = await prisma.chatMessage.findMany({
      where: { matchId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: { select: { name: true } } },
    });

    res.status(200).json({
      messages: messages.reverse().map((m) => ({
        id: m.id,
        userName: m.user.name,
        body: m.body,
        createdAt: m.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});
