export type AuthAction = 'ALLOW' | 'CHALLENGE' | 'BLOCK';

export const ACTIONS: Record<string, AuthAction> = {
  ALLOW: 'ALLOW',
  CHALLENGE: 'CHALLENGE',
  BLOCK: 'BLOCK'
};

const THRESHOLDS = {
  ALLOW: 80,
  CHALLENGE: 40
};

export class PolicyEnforcer {
  static decide(score: number): AuthAction {
    if (score >= THRESHOLDS.ALLOW) {
      return ACTIONS.ALLOW;
    } else if (score >= THRESHOLDS.CHALLENGE) {
      return ACTIONS.CHALLENGE;
    } else {
      return ACTIONS.BLOCK;
    }
  }
}
