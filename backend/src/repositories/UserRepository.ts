import { prisma } from '../database/client';
import { User } from '../types';

export class UserRepository {
  async findByUsername(username: string) {
    return prisma.user.findUnique({
      where: { username },
      include: {
        trustedDevices: true
      }
    });
  }

  async create(username: string, passwordHash: string) {
    return prisma.user.create({
      data: {
        username,
        passwordHash,
      }
    });
  }

  async updateBaseline(userId: number, city: string, country: string) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        usualCity: city,
        usualCountry: country
      }
    });
  }

  async getTrustedDevices(userId: number): Promise<string[]> {
    const devices = await prisma.trustedDevice.findMany({
      where: { userId },
      select: { deviceHash: true }
    });
    return devices.map(d => d.deviceHash);
  }

  async addTrustedDevice(userId: number, deviceHash: string) {
    return prisma.trustedDevice.create({
      data: {
        userId,
        deviceHash
      }
    });
  }
}

// Export a singleton instance for now, but we'll move to DI
export const userRepository = new UserRepository();
