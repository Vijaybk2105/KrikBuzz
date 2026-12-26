import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { formatDismissalLine, formatOvers, isBowlerWicket, type Ball, type DismissalType } from '@krikbuzz/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { prisma } from '../db/prisma.js';
import { eventBus, type BusEvent } from '../events/eventBus.js';

interface ClientState {
  ws: WebSocket;
  matchId: string;
  channelsAll: boolean;
  phase: 'REPLAYING' | 'LIVE';
  buffer: Ball[];
  lastSent: number;
  isAlive: boolean;
}

const MAX_BUFFERED_BYTES = 1024 * 1024; // 1 MB
const REPLAY_CACHE_LIMIT = 200;

export function attachWebSocketHub(server: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set<ClientState>();
  const replayCache = new Map<string, Ball[]>();
  const inflightWarm = new Map<string, Promise<Ball[]>>();

  async function getCachedReplay(matchId: string): Promise<Ball[]> {
    const cached = replayCache.get(matchId);
    if (cached) return cached;

    let pending = inflightWarm.get(matchId);
    if (!pending) {
      pending = (async () => {
        const players = await prisma.player.findMany({ select: { id: true, name: true } });
        const playerMap = new Map(players.map((p) => [p.id, p.name]));
        const deliveries = await prisma.delivery.findMany({
          where: { matchId },
          orderBy: { seq: 'desc' },
          take: REPLAY_CACHE_LIMIT,
          include: { innings: { include: { game: { select: { cycle: true } } } } },
        });
        const balls: Ball[] = deliveries.reverse().map((d) => {
          const stateAfter = d.stateAfter as { runs?: number; wickets?: number; legalBalls?: number; target?: number | null };
          return {
            seq: Number(d.seq),
            matchId: d.matchId,
            cycle: d.innings.game.cycle,
            innings: d.innings.number,
            over: d.over,
            ball: d.ball,
            striker: { id: d.strikerId, name: playerMap.get(d.strikerId) ?? 'Batter' },
            nonStriker: { id: d.nonStrikerId, name: playerMap.get(d.nonStrikerId) ?? 'Non-Striker' },
            bowler: { id: d.bowlerId, name: playerMap.get(d.bowlerId) ?? 'Bowler' },
            batterRuns: d.batterRuns,
            extraRuns: d.extraRuns,
            extraType: d.extraType as Ball['extraType'],
            totalRuns: d.totalRuns,
            isLegal: d.isLegal,
            isFreeHit: d.isFreeHit,
            wicket: d.isWicket && d.dismissalType && d.dismissedPlayerId
              ? {
                  type: d.dismissalType as NonNullable<Ball['wicket']>['type'],
                  playerOut: { id: d.dismissedPlayerId, name: playerMap.get(d.dismissedPlayerId) ?? 'Batter' },
                  fielder: d.fielderId ? { id: d.fielderId, name: playerMap.get(d.fielderId) ?? 'Fielder' } : null,
                  isBowlerWicket: isBowlerWicket(d.dismissalType as DismissalType),
                  description: formatDismissalLine({
                    playerOutName: playerMap.get(d.dismissedPlayerId) ?? 'Batter',
                    dismissalType: d.dismissalType,
                    bowlerName: playerMap.get(d.bowlerId) ?? null,
                    fielderName: d.fielderId ? playerMap.get(d.fielderId) ?? null : null,
                    bowlerId: d.bowlerId,
                    fielderId: d.fielderId,
                  }),
                }
              : null,
            commentary: d.commentary,
            score: {
              runs: stateAfter.runs ?? 0,
              wickets: stateAfter.wickets ?? 0,
              overs: formatOvers(stateAfter.legalBalls ?? 0),
              target: stateAfter.target ?? null,
            },
            timestamp: d.createdAt.toISOString(),
          };
        });
        replayCache.set(matchId, balls);
        return balls;
      })().finally(() => {
        inflightWarm.delete(matchId);
      });
      inflightWarm.set(matchId, pending);
    }
    return pending;
  }

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    const origin = req.headers.origin;
    if (origin && !env.webOriginsList.includes(origin)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const matchId = url.searchParams.get('matchId');
    const sinceParam = url.searchParams.get('since');
    const channelsAll = url.searchParams.get('channels') === 'all';

    if (!matchId) {
      ws.close(1008, 'matchId is required');
      return;
    }

    let since: number | null = null;
    if (sinceParam !== null) {
      const parsed = Number(sinceParam);
      if (!Number.isInteger(parsed) || parsed < 0) {
        ws.close(1008, 'since must be a non-negative integer');
        return;
      }
      since = parsed;
    }

    const client: ClientState = {
      ws,
      matchId,
      channelsAll,
      phase: since !== null ? 'REPLAYING' : 'LIVE',
      buffer: [],
      lastSent: since ?? 0,
      isAlive: true,
    };

    clients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', (data) => {
      if (data.toString() === 'ping') {
        ws.send('pong');
      }
    });

    ws.on('close', () => {
      clients.delete(client);
    });

    if (since !== null) {
      try {
        const allCached = await getCachedReplay(matchId);
        const earliestSeq = allCached[0]?.seq;
        if (earliestSeq && since > 0 && since < earliestSeq - 1) {
          ws.send(JSON.stringify({ type: 'resync' }));
        }

        const ballsToSend = allCached.filter((b) => b.seq > since);
        for (const ball of ballsToSend) {
          if (ws.readyState !== WebSocket.OPEN) break;
          ws.send(JSON.stringify({ type: 'ball', ...ball }));
          client.lastSent = ball.seq;
        }

        // Synchronous handoff from REPLAYING to LIVE
        for (const bufferedBall of client.buffer) {
          if (bufferedBall.seq > client.lastSent && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ball', ...bufferedBall }));
            client.lastSent = bufferedBall.seq;
          }
        }
        client.buffer = [];
        client.phase = 'LIVE';
      } catch (err) {
        logger.error({ err }, 'WS replay failed');
        ws.close(1011, 'Replay error');
      }
    }
  });

  const lastBroadcastSeq = new Map<string, number>();
  const unsubscribe = eventBus.subscribe((event: BusEvent) => {
    if (event.type === 'ball') {
      const prev = lastBroadcastSeq.get(event.matchId) ?? 0;
      if (event.payload.seq > prev) lastBroadcastSeq.set(event.matchId, event.payload.seq);
      const list = replayCache.get(event.matchId);
      if (list) {
        const last = list[list.length - 1];
        if (!last || event.payload.seq > last.seq) {
          list.push(event.payload);
          if (list.length > REPLAY_CACHE_LIMIT) list.shift();
        }
      }
    }
    const serialized =
      event.type === 'ball'
        ? JSON.stringify({ type: 'ball', ...event.payload })
        : JSON.stringify({ type: event.type, ...((event.payload as object) ?? {}) });

    for (const client of clients) {
      if (client.matchId !== event.matchId) continue;
      if (client.ws.readyState !== WebSocket.OPEN) continue;

      if (client.ws.bufferedAmount > MAX_BUFFERED_BYTES) {
        client.ws.terminate();
        clients.delete(client);
        continue;
      }

      if (event.type === 'ball') {
        if (client.phase === 'REPLAYING') {
          client.buffer.push(event.payload);
        } else if (event.payload.seq > client.lastSent) {
          client.ws.send(serialized);
          client.lastSent = event.payload.seq;
        }
      } else if (client.channelsAll && client.phase === 'LIVE') {
        client.ws.send(serialized);
      }
    }
  });

  const pingInterval = setInterval(() => {
    for (const client of clients) {
      if (!client.isAlive) {
        client.ws.terminate();
        clients.delete(client);
        continue;
      }
      client.isAlive = false;
      client.ws.ping();
    }
  }, 30_000);

  // DB polling fallback for non-leader instances when Redis Pub/Sub is unavailable
  let pollInFlight = false;
  const dbPollInterval = setInterval(async () => {
    if (pollInFlight || clients.size === 0) return;
    if (eventBus.getStatus().mode === 'redis' && eventBus.getStatus().ready) return;

    const activeMatches = new Set<string>();
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) activeMatches.add(c.matchId);
    }
    if (activeMatches.size === 0) return;

    pollInFlight = true;
    try {
      const players = await prisma.player.findMany({ select: { id: true, name: true } });
      const playerMap = new Map(players.map((p) => [p.id, p.name]));

      for (const matchId of activeMatches) {
        const cached = replayCache.get(matchId);
        let lastKnown = lastBroadcastSeq.get(matchId) ?? cached?.[cached.length - 1]?.seq ?? 0;
        if (lastKnown === 0) {
          const latest = await prisma.delivery.findFirst({
            where: { matchId },
            orderBy: { seq: 'desc' },
            select: { seq: true },
          });
          lastKnown = latest ? Number(latest.seq) : 0;
          lastBroadcastSeq.set(matchId, lastKnown);
          continue;
        }

        const newer = await prisma.delivery.findMany({
          where: { matchId, seq: { gt: BigInt(lastKnown) } },
          orderBy: { seq: 'asc' },
          take: 50,
          include: { innings: { include: { game: { select: { cycle: true } } } } },
        });
        if (newer.length === 0) continue;

        for (const d of newer) {
          const stateAfter = d.stateAfter as { runs?: number; wickets?: number; legalBalls?: number; target?: number | null };
          const ball: Ball = {
            seq: Number(d.seq),
            matchId: d.matchId,
            cycle: d.innings.game.cycle,
            innings: d.innings.number,
            over: d.over,
            ball: d.ball,
            striker: { id: d.strikerId, name: playerMap.get(d.strikerId) ?? 'Batter' },
            nonStriker: { id: d.nonStrikerId, name: playerMap.get(d.nonStrikerId) ?? 'Non-Striker' },
            bowler: { id: d.bowlerId, name: playerMap.get(d.bowlerId) ?? 'Bowler' },
            batterRuns: d.batterRuns,
            extraRuns: d.extraRuns,
            extraType: d.extraType as Ball['extraType'],
            totalRuns: d.totalRuns,
            isLegal: d.isLegal,
            isFreeHit: d.isFreeHit,
            wicket: d.isWicket && d.dismissalType && d.dismissedPlayerId
              ? {
                  type: d.dismissalType as NonNullable<Ball['wicket']>['type'],
                  playerOut: { id: d.dismissedPlayerId, name: playerMap.get(d.dismissedPlayerId) ?? 'Batter' },
                  fielder: d.fielderId ? { id: d.fielderId, name: playerMap.get(d.fielderId) ?? 'Fielder' } : null,
                  isBowlerWicket: isBowlerWicket(d.dismissalType as DismissalType),
                  description: formatDismissalLine({
                    playerOutName: playerMap.get(d.dismissedPlayerId) ?? 'Batter',
                    dismissalType: d.dismissalType,
                    bowlerName: playerMap.get(d.bowlerId) ?? null,
                    fielderName: d.fielderId ? playerMap.get(d.fielderId) ?? null : null,
                    bowlerId: d.bowlerId,
                    fielderId: d.fielderId,
                  }),
                }
              : null,
            commentary: d.commentary,
            score: {
              runs: stateAfter.runs ?? 0,
              wickets: stateAfter.wickets ?? 0,
              overs: formatOvers(stateAfter.legalBalls ?? 0),
              target: stateAfter.target ?? null,
            },
            timestamp: d.createdAt.toISOString(),
          };

          lastBroadcastSeq.set(matchId, ball.seq);
          const list = replayCache.get(matchId);
          if (list) {
            const tail = list[list.length - 1];
            if (!tail || ball.seq > tail.seq) {
              list.push(ball);
              if (list.length > REPLAY_CACHE_LIMIT) list.shift();
            }
          }

          const serialized = JSON.stringify({ type: 'ball', ...ball });
          for (const client of clients) {
            if (client.matchId !== matchId || client.ws.readyState !== WebSocket.OPEN) continue;
            if (client.phase === 'REPLAYING') {
              client.buffer.push(ball);
            } else if (ball.seq > client.lastSent) {
              client.ws.send(serialized);
              client.lastSent = ball.seq;
            }
          }
        }
      }
    } catch (err) {
      logger.warn({ operation: 'ws_db_poll', message: (err as Error).message }, 'WS DB poll fallback error');
    } finally {
      pollInFlight = false;
    }
  }, 1000);

  return () => {
    clearInterval(pingInterval);
    clearInterval(dbPollInterval);
    unsubscribe();
    wss.close();
  };
}
