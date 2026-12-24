import { prisma } from '../database/client';
import { UserRole } from '../types';

export class UserRepository {
  async findByUsername(username: string) {
    return prisma.user.findUnique({ where: { username } });
  }

  async findByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  }

  async findById(id: number) {
    return prisma.user.findUnique({ where: { id } });
  }

  async create(data: { username: string; email: string; passwordHash: string; role?: UserRole }) {
    return prisma.user.create({ data });
  }

  async setRole(userId: number, role: UserRole) {
    return prisma.user.update({ where: { id: userId }, data: { role } });
  }

  async setPasswordHash(userId: number, passwordHash: string) {
    return prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  }

  /** Records a successful sign-in, and moves the usual location when one is given. */
  async recordSuccessfulLogin(userId: number, location?: { city: string; country: string }) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        lastLoginAt: new Date(),
        ...(location ? { usualCity: location.city, usualCountry: location.country } : {}),
      },
    });
  }

  async getTrustedDevices(userId: number): Promise<string[]> {
    const devices = await prisma.trustedDevice.findMany({
      where: { userId },
      select: { deviceHash: true },
    });
    return devices.map((device) => device.deviceHash);
  }

  /** Adds the device, or refreshes lastSeen if it is already trusted. */
  async trustDevice(userId: number, deviceHash: string) {
    return prisma.trustedDevice.upsert({
      where: { userId_deviceHash: { userId, deviceHash } },
      create: { userId, deviceHash },
      update: { lastSeen: new Date() },
    });
  }
}

export const userRepository = new UserRepository();
