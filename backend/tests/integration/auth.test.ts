import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { config } from '../../src/config/env';
import { prisma } from '../../src/database/client';
import { StaticGeoProvider } from '../../src/services/IPLookupService';
import { MemoryMailer } from '../../src/services/Mailer';

const HOME_IP = '41.210.1.1';
const HOME_CITY_2_IP = '41.210.2.2';
const LONDON_IP = '81.2.69.160';
const LAPTOP = 'a'.repeat(64);
const ATTACKER_DEVICE = 'b'.repeat(64);

const geo = new StaticGeoProvider({
  [HOME_IP]: { city: 'Kampala', country: 'UG', timezone: 'Africa/Kampala' },
  [HOME_CITY_2_IP]: { city: 'Mbarara', country: 'UG', timezone: 'Africa/Kampala' },
  [LONDON_IP]: { city: 'London', country: 'GB', timezone: 'Europe/London' },
});

// Fixed at 10:00 UTC so the "unusual hour" rule never fires by accident.
let clock = new Date('2026-12-23T10:00:00Z');
const mailer = new MemoryMailer();
const app = createApp({ geo, mailer, now: () => clock });

const credentials = { username: 'nabasa', email: 'nabasa@example.com', password: 'correct-horse-battery' };

const register = () => request(app).post('/api/register').send(credentials);
const login = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .post('/api/login')
    .send({ username: credentials.username, password: credentials.password, deviceHash: LAPTOP, ip: HOME_IP, ...overrides });
const verify = (challengeId: string, code: string) =>
  request(app).post('/api/challenge/verify').send({ challengeId, code });

/** Registers and completes the first-login challenge, so the baseline is Kampala + LAPTOP. */
const establishBaseline = async () => {
  await register().expect(201);
  const first = await login().expect(200);
  expect(first.body.action).toBe('CHALLENGE');
  const done = await verify(first.body.challengeId, first.body.demoCode).expect(200);
  return done.body.token as string;
};

const makeAdmin = async () => {
  await prisma.user.update({ where: { username: credentials.username }, data: { role: 'ADMIN' } });
};

beforeEach(async () => {
  clock = new Date('2026-12-23T10:00:00Z');
  mailer.sent.length = 0;
  await prisma.challenge.deleteMany();
  await prisma.loginAttempt.deleteMany();
  await prisma.trustedDevice.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('registration', () => {
  it('creates an account without exposing the password hash', async () => {
    const res = await register().expect(201);
    expect(res.body.user).toMatchObject({ username: 'nabasa', email: 'nabasa@example.com' });
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');
    const stored = await prisma.user.findUniqueOrThrow({ where: { username: 'nabasa' } });
    expect(stored.passwordHash).not.toBe(credentials.password);
    expect(stored.role).toBe('USER');
  });

  it('rejects duplicates and bad input with a readable message', async () => {
    await register().expect(201);
    await register().expect(409);
    const bad = await request(app).post('/api/register').send({ username: 'x', email: 'nope', password: 'short' }).expect(400);
    expect(typeof bad.body.error).toBe('string');
    expect(bad.body.issues.length).toBeGreaterThan(0);
  });
});

describe('the MVP story', () => {
  it('challenges the first sign-in, then learns the baseline and allows the next one', async () => {
    await register().expect(201);

    const first = await login().expect(200);
    expect(first.body).toMatchObject({ action: 'CHALLENGE', score: 65 });
    expect(first.body.token).toBeUndefined();
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]).toMatchObject({ to: 'nabasa@example.com', city: 'Kampala' });
    expect(first.body.demoCode).toBe(mailer.sent[0].code);

    const verified = await verify(first.body.challengeId, first.body.demoCode).expect(200);
    expect(verified.body.action).toBe('ALLOW');
    expect(verified.body.token).toEqual(expect.any(String));

    const user = await prisma.user.findUniqueOrThrow({ where: { username: 'nabasa' }, include: { trustedDevices: true } });
    expect(user).toMatchObject({ usualCity: 'Kampala', usualCountry: 'UG' });
    expect(user.trustedDevices.map((d) => d.deviceHash)).toEqual([LAPTOP]);

    const second = await login().expect(200);
    expect(second.body).toMatchObject({ action: 'ALLOW', score: 100 });
    expect(second.body.token).toEqual(expect.any(String));
  });

  it('blocks stolen credentials from another country and device, and logs why', async () => {
    await establishBaseline();
    const attack = await login({ ip: LONDON_IP, deviceHash: ATTACKER_DEVICE }).expect(403);
    expect(attack.body).toMatchObject({ action: 'BLOCK', score: 10 });
    expect(attack.body.message).toContain('London, GB');
    expect(attack.body.token).toBeUndefined();

    const logged = await prisma.loginAttempt.findFirstOrThrow({ where: { actionTaken: 'BLOCK' } });
    expect(logged).toMatchObject({ attemptCity: 'London', attemptCountry: 'GB', wasTrustedDevice: false, trustScore: 10 });
    const codes = JSON.parse(logged.signals).map((s: { code: string }) => s.code);
    expect(codes).toEqual(expect.arrayContaining(['COUNTRY_MISMATCH', 'UNTRUSTED_DEVICE', 'SIMULATED_IP']));
  });

  it('challenges a trusted device abroad, and moves the usual location once verified', async () => {
    await establishBaseline();
    const abroad = await login({ ip: LONDON_IP }).expect(200);
    expect(abroad.body).toMatchObject({ action: 'CHALLENGE', score: 50 });

    await verify(abroad.body.challengeId, abroad.body.demoCode).expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { username: 'nabasa' } });
    expect(user).toMatchObject({ usualCity: 'London', usualCountry: 'GB' });

    const attempt = await prisma.loginAttempt.findFirstOrThrow({ where: { actionTaken: 'CHALLENGE' }, orderBy: { id: 'desc' } });
    expect(attempt.challengeStatus).toBe('VERIFIED');
  });

  it('challenges a new device at home and trusts it after verification', async () => {
    await establishBaseline();
    const phone = 'c'.repeat(64);
    const res = await login({ deviceHash: phone }).expect(200);
    expect(res.body).toMatchObject({ action: 'CHALLENGE', score: 60 });
    await verify(res.body.challengeId, res.body.demoCode).expect(200);
    const next = await login({ deviceHash: phone }).expect(200);
    expect(next.body.action).toBe('ALLOW');
  });

  it('still learns a baseline when the location lookup is down at the first sign-in', async () => {
    await register().expect(201);
    const first = await login({ ip: '203.0.113.9' }).expect(200);
    await verify(first.body.challengeId, first.body.demoCode).expect(200);

    // Same device, lookup still down: trusted device carries it, with the moderate penalty.
    const stillDown = await login({ ip: '203.0.113.9' }).expect(200);
    expect(stillDown.body).toMatchObject({ action: 'CHALLENGE', score: 75 });

    // Lookup back: allowed, and the location is learned.
    const back = await login().expect(200);
    expect(back.body).toMatchObject({ action: 'ALLOW', score: 100 });
    const user = await prisma.user.findUniqueOrThrow({ where: { username: 'nabasa' } });
    expect(user).toMatchObject({ usualCity: 'Kampala', usualCountry: 'UG' });
  });

  it('treats an unknown location as a moderate risk, not a city mismatch', async () => {
    await establishBaseline();
    const res = await login({ ip: '203.0.113.9' }).expect(200);
    expect(res.body).toMatchObject({ action: 'CHALLENGE', score: 75 });
    expect(res.body.message).toContain('an unrecognised location');
  });
});

describe('step-up verification', () => {
  it('rejects a wrong code, counts down, and fails after the limit', async () => {
    await register().expect(201);
    const { body } = await login().expect(200);
    const wrong = body.demoCode === '000000' ? '111111' : '000000';

    for (let left = config.challengeMaxAttempts - 1; left > 0; left--) {
      const res = await verify(body.challengeId, wrong).expect(401);
      expect(res.body).toMatchObject({ reason: 'INVALID_CODE', attemptsLeft: left });
    }
    const last = await verify(body.challengeId, wrong).expect(410);
    expect(last.body.reason).toBe('TOO_MANY_ATTEMPTS');

    // Even the right code is refused now.
    await verify(body.challengeId, body.demoCode).expect(410);
    const attempt = await prisma.loginAttempt.findFirstOrThrow({ where: { actionTaken: 'CHALLENGE' } });
    expect(attempt.challengeStatus).toBe('FAILED');
  });

  it('expires codes after the time limit', async () => {
    await register().expect(201);
    const { body } = await login().expect(200);
    clock = new Date(clock.getTime() + (config.challengeTtlMinutes + 1) * 60_000);
    const res = await verify(body.challengeId, body.demoCode).expect(410);
    expect(res.body.reason).toBe('EXPIRED');
  });

  it('only lets a code be used once', async () => {
    await register().expect(201);
    const { body } = await login().expect(200);
    await verify(body.challengeId, body.demoCode).expect(200);
    const again = await verify(body.challengeId, body.demoCode).expect(410);
    expect(again.body.reason).toBe('ALREADY_USED');
  });

  it('closes an older challenge when a new one starts', async () => {
    await register().expect(201);
    const first = await login().expect(200);
    const second = await login().expect(200);
    expect((await verify(first.body.challengeId, first.body.demoCode).expect(410)).body.reason).toBe('EXPIRED');
    await verify(second.body.challengeId, second.body.demoCode).expect(200);
  });

  it('returns 404 for an unknown challenge', async () => {
    await verify('00000000-0000-4000-8000-000000000000', '123456').expect(404);
  });
});

describe('credential checks', () => {
  it('gives the same answer for a wrong password and an unknown user, and logs both', async () => {
    await register().expect(201);
    const wrongPassword = await login({ password: 'not-the-password' }).expect(401);
    const unknownUser = await login({ username: 'ghost' }).expect(401);
    expect(wrongPassword.body.error).toBe(unknownUser.body.error);

    const denied = await prisma.loginAttempt.findMany({ where: { actionTaken: 'DENIED' } });
    expect(denied.map((a) => a.usernameAttempted).sort()).toEqual(['ghost', 'nabasa']);
  });

  it('locks the account after repeated wrong passwords, then recovers after the window', async () => {
    await establishBaseline();
    for (let i = 0; i < config.lockoutMaxFailures; i++) {
      await login({ password: 'wrong-password' }).expect(401);
    }
    const locked = await login().expect(429);
    expect(locked.body.action).toBe('LOCKED');

    clock = new Date(clock.getTime() + (config.lockoutWindowMinutes + 1) * 60_000);
    const ok = await login().expect(200);
    expect(ok.body.action).toBe('ALLOW');
  });

  it('lowers trust after a few recent failures even with the right password', async () => {
    await establishBaseline();
    for (let i = 0; i < 3; i++) await login({ password: 'wrong-password' }).expect(401);
    const res = await login().expect(200);
    expect(res.body).toMatchObject({ action: 'ALLOW', score: 80 });
  });

  it('rejects a malformed device fingerprint', async () => {
    await register().expect(201);
    await login({ deviceHash: 'not-a-hash' }).expect(400);
  });
});

describe('demo mode and client IPs', () => {
  it('ignores a client-supplied IP when demo mode is off', async () => {
    const strictApp = createApp({ geo, mailer, now: () => clock, config: { ...config, demoMode: false } });
    await register().expect(201);
    const res = await request(strictApp)
      .post('/api/login')
      .send({ username: credentials.username, password: credentials.password, deviceHash: LAPTOP, ip: HOME_IP })
      .expect(200);
    expect(res.body.action).toBe('CHALLENGE');
    expect(res.body.demoCode).toBeUndefined();
    const attempt = await prisma.loginAttempt.findFirstOrThrow({ where: { actionTaken: 'CHALLENGE' } });
    // supertest connects from loopback, which is what got scored
    expect(attempt.ipAddress).not.toBe(HOME_IP);
    expect(attempt.attemptCity).toBe('Unknown');
  });

  it('reports demo mode to the frontend', async () => {
    const res = await request(app).get('/api/config').expect(200);
    expect(res.body).toEqual({ demoMode: true });
  });
});

describe('sessions and the audit log', () => {
  it('returns the signed-in profile from /me', async () => {
    const token = await establishBaseline();
    const res = await request(app).get('/api/me').set('Authorization', `Bearer ${token}`).expect(200);
    expect(res.body).toMatchObject({ username: 'nabasa', role: 'USER', usualCity: 'Kampala', trustedDeviceCount: 1 });
    await request(app).get('/api/me').expect(401);
    await request(app).get('/api/me').set('Authorization', 'Bearer not-a-token').expect(401);
  });

  it('keeps the audit log away from anonymous users and non-admins', async () => {
    const token = await establishBaseline();
    await request(app).get('/api/admin/logs').expect(401);
    await request(app).get('/api/logs').expect(401);
    await request(app).get('/api/admin/logs').set('Authorization', `Bearer ${token}`).expect(403);
    await request(app).get('/api/admin/stats').set('Authorization', `Bearer ${token}`).expect(403);
  });

  it('lets an admin page and filter the log and read stats', async () => {
    const token = await establishBaseline();
    await makeAdmin();
    await login({ ip: LONDON_IP, deviceHash: ATTACKER_DEVICE }).expect(403);
    await login({ password: 'wrong-password' }).expect(401);
    await login().expect(200);

    const auth = { Authorization: `Bearer ${token}` };
    const all = await request(app).get('/api/admin/logs').set(auth).expect(200);
    expect(all.body.items.map((i: { actionTaken: string }) => i.actionTaken)).toEqual(['ALLOW', 'DENIED', 'BLOCK', 'CHALLENGE']);
    expect(all.body.items[2].signals[0]).toHaveProperty('code');
    expect(all.body.items[0].user.username).toBe('nabasa');
    expect(JSON.stringify(all.body)).not.toContain('passwordHash');

    const blocked = await request(app).get('/api/admin/logs?action=BLOCK').set(auth).expect(200);
    expect(blocked.body.items).toHaveLength(1);

    const page1 = await request(app).get('/api/admin/logs?limit=2').set(auth).expect(200);
    expect(page1.body.items).toHaveLength(2);
    const page2 = await request(app).get(`/api/admin/logs?limit=2&cursor=${page1.body.nextCursor}`).set(auth).expect(200);
    expect(page2.body.items.map((i: { actionTaken: string }) => i.actionTaken)).toEqual(['BLOCK', 'CHALLENGE']);
    expect(page2.body.nextCursor).toBeNull();

    const stats = await request(app).get('/api/admin/stats').set(auth).expect(200);
    expect(stats.body.allTime).toMatchObject({ total: 4, byAction: { ALLOW: 1, CHALLENGE: 1, BLOCK: 1, DENIED: 1, LOCKED: 0 } });
  });

  it('stops honouring a token once the account is gone', async () => {
    const token = await establishBaseline();
    await prisma.user.deleteMany();
    await request(app).get('/api/me').set('Authorization', `Bearer ${token}`).expect(401);
  });
});

describe('plumbing', () => {
  it('answers health checks and unknown routes', async () => {
    await request(app).get('/health').expect(200, { status: 'ok' });
    await request(app).get('/api/nope').expect(404);
  });

  it('rejects broken JSON with 400', async () => {
    await request(app).post('/api/login').set('Content-Type', 'application/json').send('{"username":').expect(400);
  });

  it('sends security headers', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
