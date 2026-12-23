import { describe, expect, it } from 'vitest';
import { TimeService } from '../../src/services/TimeService';
import { isPrivateIp, normalizeIp, StaticGeoProvider } from '../../src/services/IPLookupService';
import { generateCode, hashCode } from '../../src/services/ChallengeService';

describe('TimeService', () => {
  const noonUtc = new Date('2026-06-15T12:00:00Z');

  it('returns the local hour in the timezone', () => {
    expect(TimeService.getLocalHour('UTC', noonUtc)).toBe(12);
    expect(TimeService.getLocalHour('Africa/Kampala', noonUtc)).toBe(15);
    expect(TimeService.getLocalHour('America/New_York', noonUtc)).toBe(8);
  });

  it('returns 0, not 24, at midnight', () => {
    expect(TimeService.getLocalHour('UTC', new Date('2026-06-15T00:30:00Z'))).toBe(0);
  });

  it('falls back to UTC for an unknown timezone', () => {
    expect(TimeService.getLocalHour('Not/AZone', noonUtc)).toBe(12);
  });
});

describe('IP helpers', () => {
  it('strips the IPv4-mapped prefix', () => {
    expect(normalizeIp('::ffff:8.8.8.8')).toBe('8.8.8.8');
  });

  it('detects addresses that cannot be geolocated', () => {
    for (const ip of ['127.0.0.1', '::1', '10.1.2.3', '192.168.0.5', '172.20.0.1', '::ffff:127.0.0.1', 'fd00::1', 'not-an-ip']) {
      expect(isPrivateIp(ip), ip).toBe(true);
    }
    for (const ip of ['8.8.8.8', '41.210.145.1', '2001:4860:4860::8888']) {
      expect(isPrivateIp(ip), ip).toBe(false);
    }
  });

  it('resolves known addresses from a static table', async () => {
    const geo = new StaticGeoProvider({ '1.2.3.4': { city: 'Kampala', country: 'UG', timezone: 'Africa/Kampala' } });
    await expect(geo.lookup('1.2.3.4')).resolves.toMatchObject({ city: 'Kampala', resolved: true });
    await expect(geo.lookup('5.6.7.8')).resolves.toMatchObject({ resolved: false });
  });
});

describe('verification codes', () => {
  it('are six digits', () => {
    for (let i = 0; i < 200; i++) {
      expect(generateCode()).toMatch(/^\d{6}$/);
    }
  });

  it('are stored as a SHA-256 hash', () => {
    expect(hashCode('123456')).toMatch(/^[a-f0-9]{64}$/);
    expect(hashCode('123456')).not.toBe(hashCode('123457'));
  });
});
