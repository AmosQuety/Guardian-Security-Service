import { AuthAction } from '../types';

export type { AuthAction };

export const ACTIONS = {
  ALLOW: 'ALLOW',
  CHALLENGE: 'CHALLENGE',
  BLOCK: 'BLOCK',
} as const satisfies Record<AuthAction, AuthAction>;

export const THRESHOLDS = {
  ALLOW: 80,
  CHALLENGE: 40,
};

export class PolicyEnforcer {
  static decide(score: number): AuthAction {
    if (score >= THRESHOLDS.ALLOW) return ACTIONS.ALLOW;
    if (score >= THRESHOLDS.CHALLENGE) return ACTIONS.CHALLENGE;
    return ACTIONS.BLOCK;
  }
}
