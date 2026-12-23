import http from 'node:http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { createApp } from './app.js';
import { prisma } from './db/prisma.js';
import { attachWebSocketHub } from './ws/hub.js';
import { simulator } from './services/simulator.js';

const app = createApp();
const server = http.createServer(app);
const closeWs = attachWebSocketHub(server);

server.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'KrikBuzz API listening');
  void simulator.start().catch((err) => {
    logger.error({ err }, 'Failed to auto-start simulator');
  });
});

async function shutdown(signal: string) {
  logger.info({ signal }, 'Shutting down gracefully');
  await simulator.stop();
  closeWs();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  const err = reason as { name?: string; code?: string; message?: string };
  logger.error(
    { operation: 'unhandledRejection', errorName: err?.name, errorCode: err?.code, message: err?.message },
    'Unhandled promise rejection caught',
  );
});
