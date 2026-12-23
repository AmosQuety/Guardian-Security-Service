import { Baseline, CurrentAttempt, TrustEvaluation, TrustSignal } from '../types';

/**
 * Point deductions for each rule. Kept in one place so they can be tuned
 * without touching the rest of the system.
 */
export const SCORING_CONFIG = {
  MAX_SCORE: 100,
  MIN_SCORE: 0,
  // First login has no baseline, so it always gets a step-up challenge.
  FIRST_LOGIN_SCORE: 65,
  CITY_MISMATCH_PENALTY: 35,
  // A different country already implies a different city, so the city penalty
  // is not added on top. A VPN user on a trusted device gets challenged, not blocked.
  COUNTRY_MISMATCH_PENALTY: 50,
  UNTRUSTED_DEVICE_PENALTY: 40,
  UNUSUAL_TIME_PENALTY: 15,
  // Applied instead of the location rules when the IP lookup fails.
  GEO_UNAVAILABLE_PENALTY: 25,
  RECENT_FAILURES_PENALTY: 20,
  RECENT_FAILURES_THRESHOLD: 3,
  UNUSUAL_HOURS: { start: 1, end: 5 },
};

const sameText = (a: string | null | undefined, b: string | null | undefined) =>
  (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

export class TrustScorer {
  static evaluate(baseline: Baseline, current: CurrentAttempt): TrustEvaluation {
    const signals: TrustSignal[] = [];

    const hasLocation = Boolean(baseline.usualCity && baseline.usualCountry);

    // No baseline at all: nothing to compare against yet.
    if (!hasLocation && baseline.trustedDevices.length === 0) {
      signals.push({
        code: 'NO_BASELINE',
        message: 'First sign-in: no usual location or trusted device yet',
        penalty: SCORING_CONFIG.MAX_SCORE - SCORING_CONFIG.FIRST_LOGIN_SCORE,
      });
      return { score: SCORING_CONFIG.FIRST_LOGIN_SCORE, signals };
    }

    if (!current.geoResolved) {
      signals.push({
        code: 'GEO_UNAVAILABLE',
        message: 'Location could not be determined from the IP address',
        penalty: SCORING_CONFIG.GEO_UNAVAILABLE_PENALTY,
      });
    } else if (!hasLocation) {
      // A trusted device exists but the location was never learned (the lookup
      // was down when the baseline was set). It is learned on this sign-in.
    } else if (!sameText(current.country, baseline.usualCountry)) {
      signals.push({
        code: 'COUNTRY_MISMATCH',
        message: `Sign-in from ${current.country}, usual country is ${baseline.usualCountry}`,
        penalty: SCORING_CONFIG.COUNTRY_MISMATCH_PENALTY,
      });
    } else if (!sameText(current.city, baseline.usualCity)) {
      signals.push({
        code: 'CITY_MISMATCH',
        message: `Sign-in from ${current.city}, usual city is ${baseline.usualCity}`,
        penalty: SCORING_CONFIG.CITY_MISMATCH_PENALTY,
      });
    }

    if (!baseline.trustedDevices.includes(current.deviceHash)) {
      signals.push({
        code: 'UNTRUSTED_DEVICE',
        message: 'Device fingerprint has not been seen for this account',
        penalty: SCORING_CONFIG.UNTRUSTED_DEVICE_PENALTY,
      });
    }

    const { start, end } = SCORING_CONFIG.UNUSUAL_HOURS;
    if (current.hour >= start && current.hour <= end) {
      signals.push({
        code: 'UNUSUAL_HOUR',
        message: `Sign-in at ${current.hour}:00 local time`,
        penalty: SCORING_CONFIG.UNUSUAL_TIME_PENALTY,
      });
    }

    if (current.recentFailures >= SCORING_CONFIG.RECENT_FAILURES_THRESHOLD) {
      signals.push({
        code: 'RECENT_FAILURES',
        message: `${current.recentFailures} failed password attempts recently`,
        penalty: SCORING_CONFIG.RECENT_FAILURES_PENALTY,
      });
    }

    const totalPenalty = signals.reduce((sum, signal) => sum + signal.penalty, 0);
    const score = Math.max(SCORING_CONFIG.MIN_SCORE, SCORING_CONFIG.MAX_SCORE - totalPenalty);
    return { score, signals };
  }

  /** Score only, kept for callers that do not need the signals. */
  static calculateScore(baseline: Baseline, current: CurrentAttempt): number {
    return TrustScorer.evaluate(baseline, current).score;
  }
}
