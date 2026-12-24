/**
 * Creates the admin account, or promotes an existing user to admin.
 *
 *   ADMIN_USERNAME=admin ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='a long password' npm run create-admin
 *
 * Only an admin can open the audit dashboard. Like any account, the admin's
 * first sign-in on a device asks for the verification code.
 */
import { prisma } from '../database/client';
import { registerSchema } from '../middleware/validation';
import { userRepository } from '../repositories/UserRepository';
import { HashUtils } from '../utils/hash';

async function main() {
  const username = process.env.ADMIN_USERNAME;
  if (!username) {
    throw new Error('Set ADMIN_USERNAME (and ADMIN_EMAIL and ADMIN_PASSWORD for a new account).');
  }

  const existing = await userRepository.findByUsername(username);
  if (existing) {
    await userRepository.setRole(existing.id, 'ADMIN');
    if (process.env.ADMIN_PASSWORD) {
      await userRepository.setPasswordHash(existing.id, await HashUtils.hash(process.env.ADMIN_PASSWORD));
    }
    console.log(`"${username}" is now an admin.`);
    return;
  }

  const parsed = registerSchema.safeParse({
    username,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n'));
  }

  await userRepository.create({
    username: parsed.data.username,
    email: parsed.data.email,
    passwordHash: await HashUtils.hash(parsed.data.password),
    role: 'ADMIN',
  });
  console.log(`Admin "${username}" created.`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
