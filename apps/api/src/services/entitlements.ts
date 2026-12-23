import crypto from 'node:crypto';
import type { RequestHandler } from 'express';
import { getPlanByCode, type EntitlementKey, type PlanCode } from '@krikbuzz/shared';
import { prisma } from '../db/prisma.js';
import { AppError } from '../middleware/errorHandler.js';

export interface ResolvedEntitlements {
  planCode: PlanCode;
  status: 'ACTIVE' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  askDailyLimit: number;
  entitlements: readonly EntitlementKey[];
}

export function resolveEffectivePlan(sub: {
  planCode: string;
  status: string;
  currentPeriodEnd: Date | null;
  gracePeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
} | null, now = new Date()): ResolvedEntitlements {
  if (!sub) {
    const free = getPlanByCode('FREE');
    return {
      planCode: 'FREE',
      status: 'ACTIVE',
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      askDailyLimit: free.askDailyLimit,
      entitlements: free.entitlements,
    };
  }

  const periodValid = !sub.currentPeriodEnd || sub.currentPeriodEnd.getTime() > now.getTime();
  const graceValid = sub.gracePeriodEnd !== null && sub.gracePeriodEnd.getTime() > now.getTime();
  const isProActive =
    sub.planCode !== 'FREE' &&
    ((sub.status === 'ACTIVE' && periodValid) || (sub.status === 'PAST_DUE' && graceValid));

  const effectiveCode: PlanCode = isProActive ? (sub.planCode as PlanCode) : 'FREE';
  const plan = getPlanByCode(effectiveCode);

  return {
    planCode: effectiveCode,
    status: isProActive ? (sub.status as ResolvedEntitlements['status']) : sub.planCode !== 'FREE' ? 'EXPIRED' : 'ACTIVE',
    currentPeriodEnd: sub.currentPeriodEnd ? sub.currentPeriodEnd.toISOString() : null,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    askDailyLimit: plan.askDailyLimit,
    entitlements: plan.entitlements,
  };
}

export async function getUserEntitlements(userId: string): Promise<ResolvedEntitlements> {
  const sub = await prisma.userSubscription.findUnique({
    where: { userId },
    select: {
      planCode: true,
      status: true,
      currentPeriodEnd: true,
      gracePeriodEnd: true,
      cancelAtPeriodEnd: true,
    },
  });
  return resolveEffectivePlan(sub);
}

export function requireEntitlement(key: EntitlementKey): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (!req.user) {
        return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      }
      const ent = await getUserEntitlements(req.user.id);
      if (!ent.entitlements.includes(key)) {
        return next(
          new AppError(403, 'PRO_REQUIRED', `This feature requires a Pro subscription (${key})`),
        );
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function verifyWebhookSignature(rawBody: string, signature: string, secret: string): boolean {
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
