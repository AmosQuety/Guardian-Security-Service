import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanFromEnv = (fallback: boolean) =>
  z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined || value === '') return fallback;
      return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
    });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().default('file:./dev.db'),
  JWT_SECRET: z.string().optional(),
  JWT_EXPIRES_IN: z.string().default('1h'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  IP_INFO_TOKEN: z.string().optional(),
  IP_LOOKUP_TIMEOUT_MS: z.coerce.number().int().positive().default(2500),
  // Demo mode lets the client send a simulated IP address so the "VPN attack"
  // story can be shown on one machine. It must stay off in production.
  DEMO_MODE: booleanFromEnv(!isProduction),
  // Number of reverse proxies in front of the service (e.g. 1 on Render/Heroku).
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  CHALLENGE_TTL_MINUTES: z.coerce.number().int().positive().default(10),
  CHALLENGE_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  LOCKOUT_MAX_FAILURES: z.coerce.number().int().positive().default(5),
  LOCKOUT_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  // eslint-disable-next-line no-console
  console.error('Invalid environment configuration:', parsed.error.issues);
  throw new Error('Invalid environment configuration');
}

const raw = parsed.data;

if (raw.NODE_ENV === 'production') {
  if (!raw.JWT_SECRET || raw.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production');
  }
  if (raw.DEMO_MODE) {
    throw new Error('DEMO_MODE must be off in production: it lets clients choose the IP that is scored');
  }
}

// Outside production a random secret is generated per process, so tokens stop
// working after a restart. That is intended: it keeps a weak default out of the code.
const jwtSecret = raw.JWT_SECRET || crypto.randomBytes(48).toString('hex');

export const config = {
  nodeEnv: raw.NODE_ENV,
  isProduction: raw.NODE_ENV === 'production',
  isTest: raw.NODE_ENV === 'test',
  port: raw.PORT,
  databaseUrl: raw.DATABASE_URL,
  jwtSecret,
  jwtSecretIsEphemeral: !raw.JWT_SECRET,
  jwtExpiresIn: raw.JWT_EXPIRES_IN,
  corsOrigins: raw.CORS_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
  ipInfoToken: raw.IP_INFO_TOKEN,
  ipLookupTimeoutMs: raw.IP_LOOKUP_TIMEOUT_MS,
  demoMode: raw.DEMO_MODE,
  trustProxy: raw.TRUST_PROXY,
  challengeTtlMinutes: raw.CHALLENGE_TTL_MINUTES,
  challengeMaxAttempts: raw.CHALLENGE_MAX_ATTEMPTS,
  lockoutMaxFailures: raw.LOCKOUT_MAX_FAILURES,
  lockoutWindowMinutes: raw.LOCKOUT_WINDOW_MINUTES,
  rateLimitMax: raw.RATE_LIMIT_MAX,
};

export type AppConfig = typeof config;
