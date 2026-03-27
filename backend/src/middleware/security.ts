import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { Express } from 'express';

export const setupSecurity = (app: Express) => {
  // Basic security headers
  app.use(helmet());

  // Rate limiting for auth routes
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per window
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' }
  });

  app.use('/api/login', authLimiter);
  app.use('/api/register', authLimiter);
};
