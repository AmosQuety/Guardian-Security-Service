export type AuthAction = 'ALLOW' | 'CHALLENGE' | 'BLOCK';

/** Every outcome recorded in the audit log. */
export type AttemptOutcome = AuthAction | 'DENIED' | 'LOCKED';

export type ChallengeStatus = 'PENDING' | 'VERIFIED' | 'FAILED' | 'EXPIRED';

export type UserRole = 'USER' | 'ADMIN';

export interface GeoInfo {
  city: string;
  country: string;
  timezone: string;
  /** False when the lookup failed or the IP is private, so location rules are skipped. */
  resolved: boolean;
}

export interface Baseline {
  usualCity: string | null;
  usualCountry: string | null;
  trustedDevices: string[];
}

export interface CurrentAttempt {
  city: string;
  country: string;
  geoResolved: boolean;
  hour: number;
  deviceHash: string;
  recentFailures: number;
}

export type TrustSignalCode =
  | 'NO_BASELINE'
  | 'GEO_UNAVAILABLE'
  | 'CITY_MISMATCH'
  | 'COUNTRY_MISMATCH'
  | 'UNTRUSTED_DEVICE'
  | 'UNUSUAL_HOUR'
  | 'RECENT_FAILURES'
  | 'SIMULATED_IP';

/** One rule that fired while scoring, kept with the attempt so the audit log can explain a decision. */
export interface TrustSignal {
  code: TrustSignalCode;
  message: string;
  penalty: number;
}

export interface TrustEvaluation {
  score: number;
  signals: TrustSignal[];
}

export interface AuthTokenPayload {
  sub: string;
  username: string;
  role: UserRole;
}
