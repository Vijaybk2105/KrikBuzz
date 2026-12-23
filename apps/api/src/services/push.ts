import webpush from 'web-push';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { logger } from '../config/logger.js';

let vapidConfigured = false;
if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  vapidConfigured = true;
}

export async function sendWicketPush(
  matchId: string,
  payload: { title: string; body: string; seq: number },
): Promise<void> {
  if (!vapidConfigured) return;

  try {
    const subs = await prisma.pushSubscription.findMany({ where: { matchId } });
    if (subs.length === 0) return;

    const jsonPayload = JSON.stringify(payload);
    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            jsonPayload,
          );
        } catch (err: unknown) {
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) {
            await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
          } else {
            logger.warn({ operation: 'web_push', matchId, status }, 'Push notification failed');
          }
        }
      }),
    );
  } catch (err) {
    logger.warn({ err, matchId }, 'Failed to dispatch wicket push notifications');
  }
}
