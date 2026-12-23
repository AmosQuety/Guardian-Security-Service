import { NextFunction, Request, Response } from 'express';
import logger from '../utils/logger';

/** Wraps an async route handler so a rejected promise reaches the error handler. */
export const asyncHandler =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next);
  };

export const notFoundHandler = (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not Found' });
};

// Express recognises an error handler by its four arguments.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const errorHandler = (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error && typeof error === 'object' && 'type' in error && (error as { type: string }).type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' });
  }
  logger.error('Unhandled error', error instanceof Error ? { message: error.message, stack: error.stack } : { error });
  res.status(500).json({ error: 'Internal server error' });
};
