import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only use letters, numbers, dots, dashes and underscores'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    // bcrypt ignores everything after 72 bytes
    .max(72, 'Password must be at most 72 characters'),
});

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(20),
  password: z.string().min(1, 'Password is required').max(72),
  deviceHash: z
    .string()
    .regex(/^[a-f0-9]{64}$/i, 'Device fingerprint must be a SHA-256 hex string'),
  // Only honoured when DEMO_MODE is on; otherwise the server uses the address it sees.
  ip: z.string().trim().max(45).optional(),
});

export const verifyChallengeSchema = z.object({
  challengeId: z.string().uuid('Invalid challenge id'),
  code: z.string().regex(/^\d{6}$/, 'The code has 6 digits'),
});

export const logsQuerySchema = z.object({
  action: z.enum(['ALLOW', 'CHALLENGE', 'BLOCK', 'DENIED', 'LOCKED']).optional(),
  username: z.string().trim().max(20).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  cursor: z.coerce.number().int().positive().optional(),
});

const formatIssues = (error: z.ZodError) =>
  error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));

/** Validates req.body and replaces it with the parsed (trimmed, typed) value. */
export const validate =
  (schema: z.ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const issues = formatIssues(result.error);
      return res.status(400).json({ error: issues[0]?.message || 'Invalid request', issues });
    }
    req.body = result.data;
    next();
  };

/** Validates req.query and stores the parsed value on res.locals.query. */
export const validateQuery =
  (schema: z.ZodTypeAny) => (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const issues = formatIssues(result.error);
      return res.status(400).json({ error: issues[0]?.message || 'Invalid query', issues });
    }
    res.locals.query = result.data;
    next();
  };
