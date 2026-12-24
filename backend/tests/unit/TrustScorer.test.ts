import { describe, expect, it } from 'vitest';
import { SCORING_CONFIG, TrustScorer } from '../../src/services/TrustScorer';
import { PolicyEnforcer } from '../../src/services/PolicyEnforcer';
import { Baseline, CurrentAttempt } from '../../src/types';

const DEVICE = 'a'.repeat(64);
const OTHER_DEVICE = 'b'.repeat(64);

const baseline: Baseline = { usualCity: 'Kampala', usualCountry: 'UG', trustedDevices: [DEVICE] };
const home: CurrentAttempt = {
  city: 'Kampala',
  country: 'UG',
  geoResolved: true,
  hour: 14,
  deviceHash: DEVICE,
  recentFailures: 0,
};

const scoreOf = (current: Partial<CurrentAttempt>, base: Partial<Baseline> = {}) =>
  TrustScorer.evaluate({ ...baseline, ...base }, { ...home, ...current });

describe('TrustScorer', () => {
  it('gives full trust to the usual place, device and hour', () => {
    const result = scoreOf({});
    expect(result.score).toBe(100);
    expect(result.signals).toEqual([]);
    expect(PolicyEnforcer.decide(result.score)).toBe('ALLOW');
  });

  it('challenges a first sign-in with no baseline', () => {
    const result = scoreOf({}, { usualCity: null, usualCountry: null, trustedDevices: [] });
    expect(result.score).toBe(SCORING_CONFIG.FIRST_LOGIN_SCORE);
    expect(result.signals.map((s) => s.code)).toEqual(['NO_BASELINE']);
    expect(PolicyEnforcer.decide(result.score)).toBe('CHALLENGE');
  });

  it('still has a baseline when only the device was learned, and learns the location later', () => {
    const noLocation = { usualCity: null, usualCountry: null };
    expect(scoreOf({}, noLocation).score).toBe(100);
    expect(scoreOf({ geoResolved: false }, noLocation).score).toBe(100 - SCORING_CONFIG.GEO_UNAVAILABLE_PENALTY);
    expect(scoreOf({ deviceHash: OTHER_DEVICE }, noLocation).score).toBe(60);
  });

  it('challenges a new device at the usual place', () => {
    const result = scoreOf({ deviceHash: OTHER_DEVICE });
    expect(result.score).toBe(60);
    expect(PolicyEnforcer.decide(result.score)).toBe('CHALLENGE');
  });

  it('challenges a trusted device in a new country (VPN user) without stacking the city penalty', () => {
    const result = scoreOf({ city: 'London', country: 'GB' });
    expect(result.signals.map((s) => s.code)).toEqual(['COUNTRY_MISMATCH']);
    expect(result.score).toBe(50);
    expect(PolicyEnforcer.decide(result.score)).toBe('CHALLENGE');
  });

  it('blocks stolen credentials used from a new country on a new device', () => {
    const result = scoreOf({ city: 'London', country: 'GB', deviceHash: OTHER_DEVICE });
    expect(result.score).toBe(10);
    expect(PolicyEnforcer.decide(result.score)).toBe('BLOCK');
  });

  it('penalises another city in the same country', () => {
    const result = scoreOf({ city: 'Mbarara' });
    expect(result.signals.map((s) => s.code)).toEqual(['CITY_MISMATCH']);
    expect(result.score).toBe(100 - SCORING_CONFIG.CITY_MISMATCH_PENALTY);
  });

  it('compares places without case or spacing differences', () => {
    expect(scoreOf({ city: ' kampala ', country: 'ug' }).score).toBe(100);
  });

  it('penalises sign-ins between 1 and 5 AM only', () => {
    expect(scoreOf({ hour: 0 }).score).toBe(100);
    expect(scoreOf({ hour: 1 }).score).toBe(85);
    expect(scoreOf({ hour: 5 }).score).toBe(85);
    expect(scoreOf({ hour: 6 }).score).toBe(100);
  });

  it('uses a single moderate penalty when the location is unknown', () => {
    const result = scoreOf({ geoResolved: false, city: 'Unknown', country: 'Unknown' });
    expect(result.signals.map((s) => s.code)).toEqual(['GEO_UNAVAILABLE']);
    expect(result.score).toBe(100 - SCORING_CONFIG.GEO_UNAVAILABLE_PENALTY);
  });

  it('penalises recent failed passwords from the threshold up', () => {
    expect(scoreOf({ recentFailures: 2 }).score).toBe(100);
    expect(scoreOf({ recentFailures: 3 }).score).toBe(80);
  });

  it('never goes below zero', () => {
    const result = scoreOf({ city: 'X', country: 'Y', deviceHash: OTHER_DEVICE, hour: 3, recentFailures: 4 });
    expect(result.score).toBe(0);
    expect(PolicyEnforcer.decide(result.score)).toBe('BLOCK');
  });
});

describe('PolicyEnforcer', () => {
  it('maps the thresholds', () => {
    expect(PolicyEnforcer.decide(100)).toBe('ALLOW');
    expect(PolicyEnforcer.decide(80)).toBe('ALLOW');
    expect(PolicyEnforcer.decide(79)).toBe('CHALLENGE');
    expect(PolicyEnforcer.decide(40)).toBe('CHALLENGE');
    expect(PolicyEnforcer.decide(39)).toBe('BLOCK');
    expect(PolicyEnforcer.decide(0)).toBe('BLOCK');
  });
});
