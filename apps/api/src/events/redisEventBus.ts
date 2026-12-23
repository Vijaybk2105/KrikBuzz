import { EventEmitter } from 'node:events';
import { Redis } from 'ioredis';
import { logger } from '../config/logger.js';
import type { BusEvent, EventBus } from './eventBus.js';

const CHANNEL = 'krikbuzz:events';

export class RedisEventBus implements EventBus {
  private readonly pub: Redis;
  private readonly sub: Redis;
  private readonly emitter = new EventEmitter();
  private pubReady = false;
  private subReady = false;
  private errorCount = 0;
  private lastError: string | null = null;

  constructor(redisUrl: string) {
    this.emitter.setMaxListeners(500);
    this.pub = new Redis(redisUrl, { maxRetriesPerRequest: null, lazyConnect: true });
    this.sub = new Redis(redisUrl, { maxRetriesPerRequest: null, lazyConnect: true });

    this.pub.on('ready', () => {
      this.pubReady = true;
      logger.info({ operation: 'redis_pub' }, 'Redis publisher ready');
    });
    this.pub.on('close', () => {
      this.pubReady = false;
    });
    this.pub.on('error', (err: Error) => {
      this.errorCount += 1;
      this.lastError = err.message;
      logger.warn({ operation: 'redis_pub', message: err.message }, 'Redis publisher error');
    });

    this.sub.on('ready', () => {
      this.subReady = true;
      void this.sub.subscribe(CHANNEL).catch((err: Error) => {
        this.errorCount += 1;
        this.lastError = err.message;
        logger.warn({ operation: 'redis_sub_subscribe', message: err.message }, 'Redis subscribe failed');
      });
    });
    this.sub.on('close', () => {
      this.subReady = false;
    });
    this.sub.on('error', (err: Error) => {
      this.errorCount += 1;
      this.lastError = err.message;
      logger.warn({ operation: 'redis_sub', message: err.message }, 'Redis subscriber error');
    });

    this.sub.on('message', (_ch: string, raw: string) => {
      try {
        const event = JSON.parse(raw) as BusEvent;
        this.emitter.emit('event', event);
      } catch {
        // Ignore malformed message
      }
    });

    void this.pub.connect().catch((err: Error) => {
      this.errorCount += 1;
      this.lastError = err.message;
      logger.warn({ operation: 'redis_pub_connect', message: err.message }, 'Redis pub connect failed');
    });
    void this.sub.connect().catch((err: Error) => {
      this.errorCount += 1;
      this.lastError = err.message;
      logger.warn({ operation: 'redis_sub_connect', message: err.message }, 'Redis sub connect failed');
    });
  }

  getStatus() {
    return {
      mode: 'redis' as const,
      ready: this.pubReady && this.subReady,
      errorCount: this.errorCount,
      lastError: this.lastError,
    };
  }

  publish(event: BusEvent): void {
    // Always fall back to local emission when Redis publisher is unavailable so leader WS clients stay live
    if (!this.pubReady) {
      this.emitter.emit('event', event);
      return;
    }
    const serialized = JSON.stringify(event);
    void this.pub.publish(CHANNEL, serialized).catch((err: Error) => {
      this.errorCount += 1;
      this.lastError = err.message;
      logger.warn({ operation: 'redis_publish', message: err.message }, 'Redis publish failed; emitting locally');
      this.emitter.emit('event', event);
    });
  }

  subscribe(handler: (event: BusEvent) => void): () => void {
    this.emitter.on('event', handler);
    return () => {
      this.emitter.off('event', handler);
    };
  }
}
