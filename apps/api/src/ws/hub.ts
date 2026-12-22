import type { Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { formatOvers, type Ball } from '@krikbuzz/shared';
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

export function attachWebSocketHub(server: HttpServer) {
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Set<ClientState>();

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
        const players = await prisma.player.findMany({ select: { id: true, name: true } });
        const playerMap = new Map(players.map((p) => [p.id, p.name]));

        const earliest = await prisma.delivery.findFirst({
          where: { matchId },
          orderBy: { seq: 'asc' },
          select: { seq: true },
        });

        if (earliest && since > 0 && since < Number(earliest.seq) - 1) {
          ws.send(JSON.stringify({ type: 'resync' }));
        }

        const deliveries = await prisma.delivery.findMany({
          where: { matchId, seq: { gt: BigInt(since) } },
          orderBy: { seq: 'asc' },
          take: 1000,
          include: { innings: { include: { game: { select: { cycle: true } } } } },
        });

        for (const d of deliveries) {
          if (ws.readyState !== WebSocket.OPEN) break;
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

  const unsubscribe = eventBus.subscribe((event: BusEvent) => {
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

  return () => {
    clearInterval(pingInterval);
    unsubscribe();
    wss.close();
  };
}
