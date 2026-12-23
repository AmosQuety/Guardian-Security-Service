import path from 'path';
import { defineConfig } from 'vitest/config';

// Absolute, so Prisma's CLI and the runtime adapter open the same file.
const testDbUrl = `file:${path.resolve(__dirname, 'tests/.tmp/test.db')}`;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'],
    // The integration tests share one SQLite file, so files run one at a time.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
      DEMO_MODE: 'true',
      JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
      RATE_LIMIT_MAX: '10000',
    },
    testTimeout: 20000,
  },
});
