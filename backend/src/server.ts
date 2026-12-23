import { createApp } from './app';
import { config } from './config/env';
import { prisma } from './database/client';
import logger from './utils/logger';

const app = createApp();

const server = app.listen(config.port, () => {
  logger.info(`Guardian backend running at http://localhost:${config.port} (${config.nodeEnv})`);
  if (config.demoMode) {
    logger.warn('DEMO_MODE is on: clients may choose the IP that is scored and see verification codes. Never use it in production.');
  }
  if (config.jwtSecretIsEphemeral) {
    logger.warn('JWT_SECRET is not set: using a random secret, so sessions end when the server restarts.');
  }
});

const shutdown = (signal: string) => {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
