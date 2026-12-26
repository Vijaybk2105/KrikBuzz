import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { matchesRouter } from './routes/matches.js';
import { homeRouter } from './routes/home.js';
import { fixturesRouter } from './routes/fixtures.js';
import { tournamentsRouter } from './routes/tournaments.js';
import { directoryRouter } from './routes/directory.js';
import { editorialRouter } from './routes/editorial.js';
import { predictionsRouter } from './routes/predictions.js';
import { chatRouter } from './routes/chat.js';
import { askRouter } from './routes/ask.js';
import { analyticsRouter } from './routes/analytics.js';
import { enhancementsRouter } from './routes/enhancements.js';
import { timelineRouter } from './routes/timeline.js';
import { subscriptionsRouter } from './routes/subscriptions.js';
import { adminRouter } from './routes/admin.js';
import { AppError, errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.webOriginsList.includes(origin)) {
          callback(null, true);
        } else {
          callback(new AppError(403, 'CORS_FORBIDDEN', 'Origin not allowed'));
        }
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '10kb' }));
  app.use(pinoHttp({ logger }));

  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    },
  });

  app.use('/api/health', healthRouter);
  app.use('/api/home', homeRouter);
  app.use('/api', fixturesRouter);
  app.use('/api', tournamentsRouter);
  app.use('/api', directoryRouter);
  app.use('/api', editorialRouter);
  app.use('/api/auth', authLimiter, authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/matches', predictionsRouter);
  app.use('/api/matches', chatRouter);
  app.use('/api/matches', askRouter);
  app.use('/api/matches', analyticsRouter);
  app.use('/api/matches', enhancementsRouter);
  app.use('/api/matches', timelineRouter);
  app.use('/api/subscriptions', subscriptionsRouter);
  app.use('/api/admin', adminRouter);

  app.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Route not found'));
  });

  app.use(errorHandler);

  return app;
}
