import { Request, Response } from 'express';
import { AppConfig } from '../config/env';
import { signToken, AuthenticatedUser } from '../middleware/auth';
import { LoginAttemptRepository, LogQuery } from '../repositories/LoginAttemptRepository';
import { UserRepository } from '../repositories/UserRepository';
import { ChallengeService } from '../services/ChallengeService';
import { GeoProvider, normalizeIp } from '../services/IPLookupService';
import { Mailer } from '../services/Mailer';
import { ACTIONS, PolicyEnforcer } from '../services/PolicyEnforcer';
import { TimeService } from '../services/TimeService';
import { TrustScorer } from '../services/TrustScorer';
import { TrustSignal, UserRole } from '../types';
import { HashUtils } from '../utils/hash';
import logger from '../utils/logger';

export interface AuthControllerDeps {
  config: AppConfig;
  users: UserRepository;
  attempts: LoginAttemptRepository;
  challenges: ChallengeService;
  geo: GeoProvider;
  mailer: Mailer;
  now: () => Date;
}

const describePlace = (city: string, country: string, resolved: boolean) =>
  resolved ? `${city}, ${country}` : 'an unrecognised location';

export class AuthController {
  constructor(private readonly deps: AuthControllerDeps) {}

  register = async (req: Request, res: Response) => {
    const { username, email, password } = req.body as { username: string; email: string; password: string };
    const { users } = this.deps;

    const [byName, byEmail] = await Promise.all([users.findByUsername(username), users.findByEmail(email)]);
    if (byName || byEmail) {
      return res.status(409).json({ error: 'That username or email is already registered' });
    }

    const passwordHash = await HashUtils.hash(password);
    const user = await users.create({ username, email, passwordHash });

    logger.info(`User registered: ${username}`);
    res.status(201).json({
      message: 'Account created. Your first sign-in will ask you to verify your email to set up your trusted device.',
      user: { id: user.id, username: user.username, email: user.email },
    });
  };

  login = async (req: Request, res: Response) => {
    const { username, password, deviceHash } = req.body as {
      username: string;
      password: string;
      deviceHash: string;
      ip?: string;
    };
    const { config, users, attempts, challenges, geo, mailer, now } = this.deps;

    // 1. Signals that do not depend on the password.
    const { ip, simulated } = this.resolveClientIp(req);
    const geoInfo = await geo.lookup(ip);
    const localHour = TimeService.getLocalHour(geoInfo.timezone, now());
    const windowStart = new Date(now().getTime() - config.lockoutWindowMinutes * 60_000);
    const recentFailures = await attempts.countRecentFailures(username, windowStart);

    const baseAttempt = {
      usernameAttempted: username,
      ipAddress: ip,
      attemptCity: geoInfo.city,
      attemptCountry: geoInfo.country,
      localHour,
      deviceHash,
      createdAt: now(),
    };

    // 2. Lock the account for a while after repeated wrong passwords.
    if (recentFailures >= config.lockoutMaxFailures) {
      const user = await users.findByUsername(username);
      await attempts.create({
        ...baseAttempt,
        userId: user?.id ?? null,
        wasTrustedDevice: false,
        trustScore: 0,
        actionTaken: 'LOCKED',
        signals: [{ code: 'RECENT_FAILURES', message: `${recentFailures} failed password attempts`, penalty: 100 }],
      });
      logger.warn(`Login LOCKED for ${username} after ${recentFailures} failures`);
      return res.status(429).json({
        action: 'LOCKED',
        error: `Too many failed sign-in attempts. Try again in ${config.lockoutWindowMinutes} minutes.`,
      });
    }

    // 3. Credentials. A missing user still costs one bcrypt compare, so timing does not reveal which usernames exist.
    const user = await users.findByUsername(username);
    const passwordOk = await HashUtils.compareOrDummy(password, user?.passwordHash);
    if (!user || !passwordOk) {
      await attempts.create({
        ...baseAttempt,
        userId: user?.id ?? null,
        wasTrustedDevice: false,
        trustScore: 0,
        actionTaken: 'DENIED',
        signals: [],
      });
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // 4. Trust scoring.
    const trustedDevices = await users.getTrustedDevices(user.id);
    const evaluation = TrustScorer.evaluate(
      { usualCity: user.usualCity, usualCountry: user.usualCountry, trustedDevices },
      {
        city: geoInfo.city,
        country: geoInfo.country,
        geoResolved: geoInfo.resolved,
        hour: localHour,
        deviceHash,
        recentFailures,
      }
    );
    const signals: TrustSignal[] = simulated
      ? [...evaluation.signals, { code: 'SIMULATED_IP', message: `Demo mode: client-supplied IP ${ip}`, penalty: 0 }]
      : evaluation.signals;
    const action = PolicyEnforcer.decide(evaluation.score);
    const wasTrustedDevice = trustedDevices.includes(deviceHash);

    const attempt = await attempts.create({
      ...baseAttempt,
      userId: user.id,
      wasTrustedDevice,
      trustScore: evaluation.score,
      actionTaken: action,
      signals,
      challengeStatus: action === ACTIONS.CHALLENGE ? 'PENDING' : null,
    });

    const place = describePlace(geoInfo.city, geoInfo.country, geoInfo.resolved);
    const reasons = signals.filter((s) => s.penalty > 0).map((s) => s.message);

    if (action === ACTIONS.BLOCK) {
      logger.warn(`Login BLOCKED for ${username} - score ${evaluation.score}`);
      return res.status(403).json({
        action,
        score: evaluation.score,
        reasons,
        message: `A sign-in from ${place} was blocked for security reasons. If this was you, please contact support.`,
      });
    }

    if (action === ACTIONS.CHALLENGE) {
      const challenge = await challenges.create({
        userId: user.id,
        loginAttemptId: attempt.id,
        deviceHash,
        city: geoInfo.city,
        country: geoInfo.country,
        geoResolved: geoInfo.resolved,
      });
      await mailer.sendVerificationCode({
        to: user.email,
        username: user.username,
        code: challenge.code,
        city: geoInfo.city,
        country: geoInfo.country,
        expiresAt: challenge.expiresAt,
      });

      const firstLogin = signals.some((s) => s.code === 'NO_BASELINE');
      logger.info(`Login CHALLENGE for ${username} - score ${evaluation.score}`);
      return res.status(200).json({
        action,
        score: evaluation.score,
        reasons,
        challengeId: challenge.id,
        expiresAt: challenge.expiresAt.toISOString(),
        message: firstLogin
          ? 'This is your first sign-in on Guardian. We sent a verification code to your email to set up this device.'
          : `We noticed a sign-in from a new device or location (${place}). We sent a verification code to your email.`,
        // Email is mocked in the MVP. In demo mode the code is returned so the flow can be shown end to end.
        ...(config.demoMode ? { demoCode: challenge.code } : {}),
      });
    }

    // ALLOW: refresh the baseline so it follows users who move.
    await users.trustDevice(user.id, deviceHash);
    await users.recordSuccessfulLogin(
      user.id,
      geoInfo.resolved ? { city: geoInfo.city, country: geoInfo.country } : undefined
    );

    const authUser: AuthenticatedUser = { id: user.id, username: user.username, role: user.role as UserRole };
    logger.info(`Login ALLOWED for ${username} - score ${evaluation.score}`);
    res.json({
      action,
      score: evaluation.score,
      reasons,
      token: signToken(authUser),
      user: authUser,
      message: 'Sign-in successful.',
    });
  };

  verifyChallenge = async (req: Request, res: Response) => {
    const { challengeId, code } = req.body as { challengeId: string; code: string };
    const { users, attempts, challenges } = this.deps;

    const result = await challenges.verify(challengeId, code);

    if (!result.ok) {
      const terminal = { EXPIRED: 'EXPIRED', TOO_MANY_ATTEMPTS: 'FAILED' } as const;
      const status = terminal[result.reason as keyof typeof terminal];
      if (status && result.loginAttemptId) {
        await attempts.setChallengeStatus(result.loginAttemptId, status);
      }
      const messages: Record<typeof result.reason, string> = {
        NOT_FOUND: 'This verification request was not found. Please sign in again.',
        EXPIRED: 'This code has expired. Please sign in again to get a new one.',
        TOO_MANY_ATTEMPTS: 'Too many wrong codes. Please sign in again to get a new one.',
        ALREADY_USED: 'This code was already used. Please sign in again.',
        INVALID_CODE: `That code is not right. ${result.attemptsLeft ?? 0} tries left.`,
      };
      const httpStatus = result.reason === 'INVALID_CODE' ? 401 : result.reason === 'NOT_FOUND' ? 404 : 410;
      return res.status(httpStatus).json({ error: messages[result.reason], reason: result.reason, attemptsLeft: result.attemptsLeft });
    }

    const { challenge } = result;
    const user = await users.findById(challenge.userId);
    if (!user) return res.status(404).json({ error: 'Account no longer exists', reason: 'NOT_FOUND' });

    // A verified step-up teaches the baseline: this device is trusted and this place becomes usual.
    await users.trustDevice(user.id, challenge.deviceHash);
    await users.recordSuccessfulLogin(
      user.id,
      challenge.geoResolved ? { city: challenge.city, country: challenge.country } : undefined
    );
    if (challenge.loginAttemptId) {
      await attempts.setChallengeStatus(challenge.loginAttemptId, 'VERIFIED');
    }

    const authUser: AuthenticatedUser = { id: user.id, username: user.username, role: user.role as UserRole };
    logger.info(`Challenge VERIFIED for ${user.username}`);
    res.json({
      action: ACTIONS.ALLOW,
      token: signToken(authUser),
      user: authUser,
      message: 'Verified. This device is now trusted.',
    });
  };

  me = async (_req: Request, res: Response) => {
    const current = res.locals.user as AuthenticatedUser;
    const user = await this.deps.users.findById(current.id);
    if (!user) return res.status(404).json({ error: 'Account no longer exists' });
    const trustedDevices = await this.deps.users.getTrustedDevices(user.id);
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      usualCity: user.usualCity,
      usualCountry: user.usualCountry,
      lastLoginAt: user.lastLoginAt,
      trustedDeviceCount: trustedDevices.length,
    });
  };

  getLogs = async (_req: Request, res: Response) => {
    const query = res.locals.query as LogQuery;
    res.json(await this.deps.attempts.list(query));
  };

  getStats = async (_req: Request, res: Response) => {
    const { now } = this.deps;
    const last24h = new Date(now().getTime() - 24 * 60 * 60 * 1000);
    const [allTime, recent] = await Promise.all([this.deps.attempts.stats(), this.deps.attempts.stats(last24h)]);
    res.json({ allTime, last24h: recent });
  };

  getConfig = (_req: Request, res: Response) => {
    res.json({ demoMode: this.deps.config.demoMode });
  };

  /**
   * The address that gets scored. In demo mode the client may send its own,
   * so one machine can play both the user and the attacker. Otherwise the
   * client value is ignored: trusting it would let an attacker claim the
   * victim's location.
   */
  private resolveClientIp(req: Request): { ip: string; simulated: boolean } {
    const supplied = (req.body as { ip?: string }).ip;
    if (this.deps.config.demoMode && supplied) {
      return { ip: normalizeIp(supplied), simulated: true };
    }
    return { ip: normalizeIp(req.ip || req.socket.remoteAddress || '0.0.0.0'), simulated: false };
  }
}
