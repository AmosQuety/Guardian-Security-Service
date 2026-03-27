import { prisma } from '../database/client';
import { LoginAttempt } from '../types';

export class LoginAttemptRepository {
  async create(data: any) {
    return prisma.loginAttempt.create({
      data: {
        userId: data.user_id,
        ipAddress: data.ip_address,
        attemptCity: data.attempt_city,
        attemptCountry: data.attempt_country,
        localHour: data.local_hour,
        deviceHash: data.device_hash,
        wasTrustedDevice: !!data.was_trusted_device,
        trustScore: data.trust_score,
        actionTaken: data.action_taken
      }
    });
  }

  async getAll() {
    return prisma.loginAttempt.findMany({
      orderBy: {
        createdAt: 'desc'
      },
      include: {
        user: {
          select: {
            username: true
          }
        }
      }
    });
  }
}

export const loginAttemptRepository = new LoginAttemptRepository();
