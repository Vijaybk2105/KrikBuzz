import { EventEmitter } from 'node:events';
import type { Ball } from '@krikbuzz/shared';
import { env } from '../config/env.js';
import { RedisEventBus } from './redisEventBus.js';

export type BusEvent =
  | { type: 'ball'; matchId: string; payload: Ball }
  | { type: 'commentary_update'; matchId: string; payload: { ballSeq: number; text: string } }
  | { type: 'analytics'; matchId: string; payload: unknown }
  | { type: 'chat'; matchId: string; payload: unknown }
  | { type: 'leaderboard'; matchId: string; payload: unknown }
  | { type: 'over_locked'; matchId: string; payload: { innings: number; over: number } }
  | { type: 'match_status'; matchId: string; payload: unknown }
  | { type: 'rain_delay'; matchId: string; payload: unknown }
  | { type: 'inspection_update'; matchId: string; payload: unknown }
  | { type: 'resumption_update'; matchId: string; payload: unknown }
  | { type: 'dls_update'; matchId: string; payload: unknown }
  | { type: 'innings_complete'; matchId: string; payload: unknown }
  | { type: 'match_complete'; matchId: string; payload: unknown };

export interface EventBusStatus {
  mode: 'memory' | 'redis';
  ready: boolean;
  errorCount: number;
  lastError: string | null;
}

export interface EventBus {
  publish(event: BusEvent): void;
  subscribe(handler: (event: BusEvent) => void): () => void;
  getStatus(): EventBusStatus;
}

export class InMemoryEventBus implements EventBus {
  private readonly emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(500);
  }

  getStatus(): EventBusStatus {
    return { mode: 'memory', ready: true, errorCount: 0, lastError: null };
  }

  publish(event: BusEvent): void {
    this.emitter.emit('event', event);
  }

  subscribe(handler: (event: BusEvent) => void): () => void {
    this.emitter.on('event', handler);
    return () => {
      this.emitter.off('event', handler);
    };
  }
}

export const eventBus: EventBus = env.REDIS_URL
  ? new RedisEventBus(env.REDIS_URL)
  : new InMemoryEventBus();
