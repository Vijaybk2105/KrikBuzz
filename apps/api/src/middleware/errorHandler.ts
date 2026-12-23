import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger.js';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function isDatabaseUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; name?: string; message?: string; cause?: unknown };
  const code = e.code ?? '';
  const msg = (e.message ?? '').toLowerCase();
  if (
    code === 'P1001' ||
    code === 'P1002' ||
    code === 'P1008' ||
    code === 'P1017' ||
    code === 'ECONNRESET' ||
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT' ||
    code === '57P01'
  ) {
    return true;
  }
  if (
    msg.includes('connection terminated') ||
    msg.includes('connection reset') ||
    msg.includes('socket') ||
    msg.includes('timeout') ||
    msg.includes("can't reach database")
  ) {
    return true;
  }
  return e.cause ? isDatabaseUnavailableError(e.cause) : false;
}

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: { code: err.code, message: err.message },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; '),
      },
    });
    return;
  }

  if (isDatabaseUnavailableError(err)) {
    logger.warn({ errName: (err as Error).name }, 'Database unavailable during request');
    res.status(503).json({
      error: { code: 'SERVICE_UNAVAILABLE', message: 'Database temporarily unavailable, please retry' },
    });
    return;
  }

  logger.error({ err }, 'Unhandled error');
  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
  });
};
