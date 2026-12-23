import express from 'express';
import { AuthController } from '../controllers/AuthController';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { asyncHandler } from '../middleware/errors';
import {
  loginSchema,
  logsQuerySchema,
  registerSchema,
  validate,
  validateQuery,
  verifyChallengeSchema,
} from '../middleware/validation';

export const createAuthRouter = (controller: AuthController) => {
  const router = express.Router();

  router.get('/config', controller.getConfig);

  router.post('/register', validate(registerSchema), asyncHandler(controller.register));
  router.post('/login', validate(loginSchema), asyncHandler(controller.login));
  router.post('/challenge/verify', validate(verifyChallengeSchema), asyncHandler(controller.verifyChallenge));

  router.get('/me', asyncHandler(requireAuth), asyncHandler(controller.me));

  // Audit log: admins only.
  const adminOnly = [asyncHandler(requireAuth), requireAdmin];
  router.get('/admin/logs', ...adminOnly, validateQuery(logsQuerySchema), asyncHandler(controller.getLogs));
  router.get('/admin/stats', ...adminOnly, asyncHandler(controller.getStats));
  // Old path kept for existing clients; same protection.
  router.get('/logs', ...adminOnly, validateQuery(logsQuerySchema), asyncHandler(controller.getLogs));

  return router;
};
