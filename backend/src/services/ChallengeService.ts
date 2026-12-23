import crypto from 'crypto';
import { prisma } from '../database/client';

export const hashCode = (code: string) => crypto.createHash('sha256').update(code).digest('hex');

/** Six-digit code from a cryptographically secure source. */
export const generateCode = () => crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');

const safeEqual = (a: string, b: string) => {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

export interface NewChallenge {
  userId: number;
  loginAttemptId: number;
  deviceHash: string;
  city: string;
  country: string;
  geoResolved: boolean;
}

export type VerifyResult =
  | {
      ok: true;
      challenge: {
        id: string;
        userId: number;
        loginAttemptId: number | null;
        deviceHash: string;
        city: string;
        country: string;
        geoResolved: boolean;
      };
    }
  | { ok: false; reason: 'NOT_FOUND' | 'EXPIRED' | 'TOO_MANY_ATTEMPTS' | 'ALREADY_USED' | 'INVALID_CODE'; attemptsLeft?: number; loginAttemptId?: number | null };

export class ChallengeService {
  constructor(
    private readonly ttlMinutes: number,
    private readonly maxAttempts: number,
    private readonly now: () => Date = () => new Date()
  ) {}

  async create(input: NewChallenge): Promise<{ id: string; code: string; expiresAt: Date }> {
    const code = generateCode();
    const id = crypto.randomUUID();
    const expiresAt = new Date(this.now().getTime() + this.ttlMinutes * 60_000);

    // Only one open challenge per user: older pending ones are closed.
    const open = await prisma.challenge.findMany({
      where: { userId: input.userId, status: 'PENDING' },
      select: { id: true, loginAttemptId: true },
    });
    if (open.length > 0) {
      await prisma.challenge.updateMany({
        where: { id: { in: open.map((c) => c.id) } },
        data: { status: 'EXPIRED' },
      });
      const attemptIds = open.map((c) => c.loginAttemptId).filter((id): id is number => id !== null);
      if (attemptIds.length > 0) {
        await prisma.loginAttempt.updateMany({
          where: { id: { in: attemptIds } },
          data: { challengeStatus: 'EXPIRED' },
        });
      }
    }

    await prisma.challenge.create({
      data: { id, ...input, codeHash: hashCode(code), expiresAt },
    });

    return { id, code, expiresAt };
  }

  async verify(challengeId: string, code: string): Promise<VerifyResult> {
    const challenge = await prisma.challenge.findUnique({ where: { id: challengeId } });
    if (!challenge) return { ok: false, reason: 'NOT_FOUND' };

    if (challenge.status === 'VERIFIED') {
      return { ok: false, reason: 'ALREADY_USED', loginAttemptId: challenge.loginAttemptId };
    }
    if (challenge.status === 'FAILED') {
      return { ok: false, reason: 'TOO_MANY_ATTEMPTS', loginAttemptId: challenge.loginAttemptId };
    }
    if (challenge.status === 'EXPIRED' || challenge.expiresAt.getTime() <= this.now().getTime()) {
      if (challenge.status !== 'EXPIRED') {
        await prisma.challenge.update({ where: { id: challenge.id }, data: { status: 'EXPIRED' } });
      }
      return { ok: false, reason: 'EXPIRED', loginAttemptId: challenge.loginAttemptId };
    }

    if (!safeEqual(hashCode(code), challenge.codeHash)) {
      const attempts = challenge.attempts + 1;
      const exhausted = attempts >= this.maxAttempts;
      await prisma.challenge.update({
        where: { id: challenge.id },
        data: { attempts, status: exhausted ? 'FAILED' : 'PENDING' },
      });
      return exhausted
        ? { ok: false, reason: 'TOO_MANY_ATTEMPTS', loginAttemptId: challenge.loginAttemptId }
        : { ok: false, reason: 'INVALID_CODE', attemptsLeft: this.maxAttempts - attempts };
    }

    // Mark used only if it is still pending, so two parallel requests cannot both succeed.
    const updated = await prisma.challenge.updateMany({
      where: { id: challenge.id, status: 'PENDING' },
      data: { status: 'VERIFIED', verifiedAt: this.now() },
    });
    if (updated.count !== 1) {
      return { ok: false, reason: 'ALREADY_USED', loginAttemptId: challenge.loginAttemptId };
    }

    return {
      ok: true,
      challenge: {
        id: challenge.id,
        userId: challenge.userId,
        loginAttemptId: challenge.loginAttemptId,
        deviceHash: challenge.deviceHash,
        city: challenge.city,
        country: challenge.country,
        geoResolved: challenge.geoResolved,
      },
    };
  }
}
