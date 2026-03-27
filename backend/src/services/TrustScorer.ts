import { Baseline, CurrentAttempt } from '../types';

export const SCORING_CONFIG = {
  CITY_MISMATCH_PENALTY: 35,
  COUNTRY_MISMATCH_PENALTY: 50,
  UNTRUSTED_DEVICE_PENALTY: 40,
  UNUSUAL_TIME_PENALTY: 15,
  MAX_SCORE: 100,
  MIN_SCORE: 0,
  FIRST_LOGIN_SCORE: 65 // Forces a CHALLENGE on first login to establish trust
};

export class TrustScorer {
  static calculateScore(baseline: Baseline, current: CurrentAttempt): number {
    // If no baseline data exists (first login), we don't grant full trust.
    // Instead, we return a score that triggers a CHALLENGE.
    if (!baseline.usual_city || !baseline.usual_country) {
      return SCORING_CONFIG.FIRST_LOGIN_SCORE;
    }

    let score = SCORING_CONFIG.MAX_SCORE;

    if (current.city !== baseline.usual_city) {
      score -= SCORING_CONFIG.CITY_MISMATCH_PENALTY;
    }

    if (current.country !== baseline.usual_country) {
      score -= SCORING_CONFIG.COUNTRY_MISMATCH_PENALTY;
    }

    const isTrustedDevice = baseline.trusted_devices.includes(current.device_hash);
    if (!isTrustedDevice) {
      score -= SCORING_CONFIG.UNTRUSTED_DEVICE_PENALTY;
    }

    // Check for "unusual" hours (e.g., 1 AM to 5 AM)
    if (current.hour >= 1 && current.hour <= 5) {
      score -= SCORING_CONFIG.UNUSUAL_TIME_PENALTY;
    }

    return Math.max(SCORING_CONFIG.MIN_SCORE, score);
  }
}
