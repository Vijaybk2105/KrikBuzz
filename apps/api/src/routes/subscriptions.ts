import { Router } from 'express';
import { z } from 'zod';
import { SUBSCRIPTION_PLANS, getPlanByCode } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  getUserEntitlements,
  requireEntitlement,
  verifyWebhookSignature,
} from '../services/entitlements.js';

export const subscriptionsRouter = Router();

// Public catalog of plans (clearly marked experimental / unvalidated pricing)
subscriptionsRouter.get('/plans', (_req, res) => {
  res.status(200).json({
    plans: SUBSCRIPTION_PLANS,
    livePaymentsEnabled: false,
    note: 'Experimental pricing. Live payment processing is disabled until account and legal review.',
  });
});

// Current authenticated user's server-authoritative entitlements
subscriptionsRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const entitlements = await getUserEntitlements(req.user!.id);
    res.status(200).json({ subscription: entitlements });
  } catch (err) {
    next(err);
  }
});

// Example Pro-gated server-enforced endpoint (never relies on client hiding alone)
subscriptionsRouter.get('/pro-check', requireAuth, requireEntitlement('ai_match_analysis'), (_req, res) => {
  res.status(200).json({ ok: true, feature: 'ai_match_analysis' });
});

// Signed, idempotent payment-provider webhook (Razorpay-style HMAC-SHA256 verification)
const WebhookBodySchema = z.object({
  eventId: z.string().min(1),
  eventType: z.enum(['subscription.activated', 'subscription.cancelled', 'payment.failed']),
  userId: z.string().uuid(),
  planCode: z.enum(['PRO_MONTHLY', 'PRO_ANNUAL']),
  providerOrderId: z.string().optional(),
  providerPaymentId: z.string().optional(),
  amountPaise: z.number().int().nonnegative().optional(),
});

subscriptionsRouter.post('/webhook', async (req, res, next) => {
  try {
    if (!env.PAYMENT_WEBHOOK_SECRET) {
      throw new AppError(503, 'WEBHOOK_NOT_CONFIGURED', 'Payment webhook secret is not configured');
    }
    const sig = String(req.headers['x-webhook-signature'] ?? '');
    const raw = JSON.stringify(req.body);
    if (!verifyWebhookSignature(raw, sig, env.PAYMENT_WEBHOOK_SECRET)) {
      throw new AppError(401, 'INVALID_SIGNATURE', 'Webhook signature verification failed');
    }

    const payload = WebhookBodySchema.parse(req.body);

    const existing = await prisma.paymentWebhookEvent.findUnique({
      where: { eventId: payload.eventId },
    });
    if (existing?.processed) {
      res.status(200).json({ status: 'duplicate_ignored', eventId: payload.eventId });
      return;
    }

    const plan = getPlanByCode(payload.planCode);
    const now = new Date();
    const durationMs = payload.planCode === 'PRO_ANNUAL' ? 365 * 86_400_000 : 30 * 86_400_000;

    await prisma.$transaction(async (tx) => {
      await tx.paymentWebhookEvent.upsert({
        where: { eventId: payload.eventId },
        create: {
          provider: 'razorpay_stub',
          eventId: payload.eventId,
          eventType: payload.eventType,
          payload: payload as object,
          processed: true,
        },
        update: { processed: true },
      });

      if (payload.eventType === 'subscription.activated') {
        await tx.userSubscription.upsert({
          where: { userId: payload.userId },
          create: {
            userId: payload.userId,
            planCode: plan.code,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: new Date(now.getTime() + durationMs),
            cancelAtPeriodEnd: false,
          },
          update: {
            planCode: plan.code,
            status: 'ACTIVE',
            currentPeriodStart: now,
            currentPeriodEnd: new Date(now.getTime() + durationMs),
            cancelAtPeriodEnd: false,
          },
        });
        await tx.paymentTransaction.create({
          data: {
            userId: payload.userId,
            planCode: plan.code,
            amountPaise: payload.amountPaise ?? plan.pricePaise,
            currency: 'INR',
            status: 'CAPTURED',
            provider: 'razorpay_stub',
            providerOrderId: payload.providerOrderId ?? null,
            providerPaymentId: payload.providerPaymentId ?? null,
            idempotencyKey: payload.eventId,
          },
        });
      } else if (payload.eventType === 'subscription.cancelled') {
        await tx.userSubscription.updateMany({
          where: { userId: payload.userId },
          data: { status: 'CANCELLED', cancelAtPeriodEnd: true },
        });
      } else if (payload.eventType === 'payment.failed') {
        await tx.userSubscription.updateMany({
          where: { userId: payload.userId },
          data: { status: 'PAST_DUE', gracePeriodEnd: new Date(now.getTime() + 3 * 86_400_000) },
        });
      }
    });

    res.status(200).json({ status: 'processed', eventId: payload.eventId });
  } catch (err) {
    next(err);
  }
});

// Admin subscription grant / revoke control
const AdminGrantSchema = z.object({
  userId: z.string().uuid(),
  planCode: z.enum(['FREE', 'PRO_MONTHLY', 'PRO_ANNUAL']),
  days: z.number().int().min(1).max(366).optional(),
});

subscriptionsRouter.post('/admin/grant', requireAuth, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const input = AdminGrantSchema.parse(req.body);
    const now = new Date();
    const days = input.days ?? (input.planCode === 'PRO_ANNUAL' ? 365 : 30);

    const updated = await prisma.userSubscription.upsert({
      where: { userId: input.userId },
      create: {
        userId: input.userId,
        planCode: input.planCode,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: input.planCode === 'FREE' ? null : new Date(now.getTime() + days * 86_400_000),
        provider: 'admin_manual',
      },
      update: {
        planCode: input.planCode,
        status: 'ACTIVE',
        currentPeriodStart: now,
        currentPeriodEnd: input.planCode === 'FREE' ? null : new Date(now.getTime() + days * 86_400_000),
        cancelAtPeriodEnd: false,
        provider: 'admin_manual',
      },
    });

    res.status(200).json({ subscription: updated });
  } catch (err) {
    next(err);
  }
});
