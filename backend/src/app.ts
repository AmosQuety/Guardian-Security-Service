import express from 'express';
import { config as defaultConfig, AppConfig } from './config/env';
import { AuthController } from './controllers/AuthController';
import { errorHandler, notFoundHandler } from './middleware/errors';
import { setupSecurity } from './middleware/security';
import { loginAttemptRepository } from './repositories/LoginAttemptRepository';
import { userRepository } from './repositories/UserRepository';
import { createAuthRouter } from './routes/auth';
import { ChallengeService } from './services/ChallengeService';
import { GeoProvider, IPLookupService } from './services/IPLookupService';
import { ConsoleMailer, Mailer } from './services/Mailer';

export interface AppDeps {
  config?: AppConfig;
  geo?: GeoProvider;
  mailer?: Mailer;
  now?: () => Date;
}

/** Builds the Express app. Dependencies can be swapped, which is how the tests run offline. */
export const createApp = (deps: AppDeps = {}) => {
  const config = deps.config ?? defaultConfig;
  const now = deps.now ?? (() => new Date());

  const app = express();
  setupSecurity(app, config);
  app.use(express.json({ limit: '10kb' }));

  const controller = new AuthController({
    config,
    users: userRepository,
    attempts: loginAttemptRepository,
    challenges: new ChallengeService(config.challengeTtlMinutes, config.challengeMaxAttempts, now),
    geo: deps.geo ?? new IPLookupService(config.ipInfoToken, config.ipLookupTimeoutMs),
    mailer: deps.mailer ?? new ConsoleMailer(!config.isProduction),
    now,
  });

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', createAuthRouter(controller));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
