import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config/env';
import { userRepository } from '../repositories/UserRepository';
import { AuthTokenPayload, UserRole } from '../types';

export interface AuthenticatedUser {
  id: number;
  username: string;
  role: UserRole;
}

export const signToken = (user: AuthenticatedUser) =>
  jwt.sign({ username: user.username, role: user.role }, config.jwtSecret, {
    subject: String(user.id),
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
    issuer: 'guardian-security-service',
    algorithm: 'HS256',
  });

const readBearer = (req: Request) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : null;
};

/**
 * Checks the bearer token and loads the user from the database, so a deleted
 * account or a changed role takes effect straight away.
 */
export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const token = readBearer(req);
  if (!token) return res.status(401).json({ error: 'Sign in required' });

  let payload: AuthTokenPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret, {
      issuer: 'guardian-security-service',
      algorithms: ['HS256'],
    }) as unknown as AuthTokenPayload;
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }

  try {
    const user = await userRepository.findById(Number(payload.sub));
    if (!user) return res.status(401).json({ error: 'Account no longer exists' });
    res.locals.user = { id: user.id, username: user.username, role: user.role as UserRole } satisfies AuthenticatedUser;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
  const user = res.locals.user as AuthenticatedUser | undefined;
  if (!user) return res.status(401).json({ error: 'Sign in required' });
  if (user.role !== 'ADMIN') return res.status(403).json({ error: 'Admin access required' });
  next();
};
