import { z } from 'zod';
import { Request, Response, NextFunction } from 'express';

export const registerSchema = z.object({
  username: z.string().min(3).max(20),
  password: z.string().min(8),
});

export const loginSchema = z.object({
  username: z.string(),
  password: z.string(),
  deviceHash: z.string(),
  ip: z.string().optional(),
});

export const validate = (schema: z.ZodSchema) => (req: Request, res: Response, next: NextFunction) => {
  try {
    schema.parse(req.body);
    next();
  } catch (error: any) {
    res.status(400).json({ error: error.errors });
  }
};
