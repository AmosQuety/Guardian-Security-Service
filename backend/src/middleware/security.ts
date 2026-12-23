import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import cors from 'cors';
import { Express } from 'express';
import { AppConfig } from '../config/env';

export const setupSecurity = (app: Express, config: AppConfig) => {
  if (config.trustProxy > 0) {
    // Needed behind a load balancer so req.ip is the client, not the proxy.
    app.set('trust proxy', config.trustProxy);
  }

  app.disable('x-powered-by');
  app.use(helmet());

  app.use(
    cors({
      origin: (origin, callback) => {
        // Requests with no Origin header (curl, server-to-server) are allowed through.
        if (!origin || config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    })
  );

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.rateLimitMax,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' },
  });

  app.use('/api/login', authLimiter);
  app.use('/api/register', authLimiter);
  app.use('/api/challenge', authLimiter);
};
