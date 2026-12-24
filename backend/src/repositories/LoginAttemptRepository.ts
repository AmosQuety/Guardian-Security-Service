import { prisma } from '../database/client';
import { AttemptOutcome, ChallengeStatus, TrustSignal } from '../types';

export interface NewLoginAttempt {
  userId: number | null;
  usernameAttempted?: string | null;
  ipAddress: string;
  attemptCity: string;
  attemptCountry: string;
  localHour: number;
  deviceHash: string;
  wasTrustedDevice: boolean;
  trustScore: number;
  actionTaken: AttemptOutcome;
  signals: TrustSignal[];
  challengeStatus?: ChallengeStatus | null;
  createdAt?: Date;
}

export interface LogQuery {
  action?: AttemptOutcome;
  username?: string;
  limit: number;
  cursor?: number;
}

const parseSignals = (raw: string): TrustSignal[] => {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};

export class LoginAttemptRepository {
  async create(data: NewLoginAttempt) {
    return prisma.loginAttempt.create({
      data: {
        ...data,
        signals: JSON.stringify(data.signals),
      },
    });
  }

  async setChallengeStatus(id: number, challengeStatus: ChallengeStatus) {
    return prisma.loginAttempt.update({ where: { id }, data: { challengeStatus } });
  }

  /** Failed password attempts for a username within the window, used for lockout and scoring. */
  async countRecentFailures(username: string, since: Date): Promise<number> {
    return prisma.loginAttempt.count({
      where: {
        actionTaken: 'DENIED',
        createdAt: { gte: since },
        OR: [{ usernameAttempted: username }, { user: { username } }],
      },
    });
  }

  /** Newest first, with cursor-based paging on id. */
  async list(query: LogQuery) {
    const rows = await prisma.loginAttempt.findMany({
      where: {
        ...(query.action ? { actionTaken: query.action } : {}),
        ...(query.username
          ? { OR: [{ usernameAttempted: query.username }, { user: { username: query.username } }] }
          : {}),
        ...(query.cursor ? { id: { lt: query.cursor } } : {}),
      },
      orderBy: { id: 'desc' },
      take: query.limit + 1,
      include: { user: { select: { username: true } } },
    });

    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    return {
      items: page.map((row) => ({ ...row, signals: parseSignals(row.signals) })),
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }

  async stats(since?: Date) {
    const grouped = await prisma.loginAttempt.groupBy({
      by: ['actionTaken'],
      where: since ? { createdAt: { gte: since } } : undefined,
      _count: { _all: true },
    });
    const counts: Record<string, number> = { ALLOW: 0, CHALLENGE: 0, BLOCK: 0, DENIED: 0, LOCKED: 0 };
    for (const group of grouped) {
      counts[group.actionTaken] = group._count._all;
    }
    const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
    return { total, byAction: counts };
  }
}

export const loginAttemptRepository = new LoginAttemptRepository();
