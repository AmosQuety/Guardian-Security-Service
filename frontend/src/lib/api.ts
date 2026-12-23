import axios, { AxiosError } from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

export const api = axios.create({ baseURL: API_URL, timeout: 15000 });

// Attach the session token, read from storage so it works outside React too.
api.interceptors.request.use((request) => {
  const token = localStorage.getItem('guardian.token');
  if (token) request.headers.set('Authorization', `Bearer ${token}`);
  return request;
});

export type Action = 'ALLOW' | 'CHALLENGE' | 'BLOCK' | 'DENIED' | 'LOCKED';

export interface SessionUser {
  id: number;
  username: string;
  role: 'USER' | 'ADMIN';
}

export interface TrustSignal {
  code: string;
  message: string;
  penalty: number;
}

export interface LoginResponse {
  action: Action;
  score?: number;
  reasons?: string[];
  message?: string;
  token?: string;
  user?: SessionUser;
  challengeId?: string;
  expiresAt?: string;
  demoCode?: string;
  error?: string;
}

export interface Profile {
  id: number;
  username: string;
  email: string | null;
  role: 'USER' | 'ADMIN';
  usualCity: string | null;
  usualCountry: string | null;
  lastLoginAt: string | null;
  trustedDeviceCount: number;
}

export interface LogEntry {
  id: number;
  user?: { username: string } | null;
  usernameAttempted: string | null;
  ipAddress: string;
  attemptCity: string;
  attemptCountry: string;
  localHour: number;
  deviceHash: string;
  wasTrustedDevice: boolean;
  trustScore: number;
  actionTaken: Action;
  signals: TrustSignal[];
  challengeStatus: string | null;
  createdAt: string;
}

export interface LogPage {
  items: LogEntry[];
  nextCursor: number | null;
}

export interface Stats {
  total: number;
  byAction: Record<Action, number>;
}

/** The most useful message from an API error. */
export const errorMessage = (error: unknown, fallback = 'Something went wrong. Please try again.') => {
  if (error instanceof AxiosError) {
    if (!error.response) return 'Cannot reach the Guardian server. Is the backend running?';
    const data = error.response.data as { error?: string; message?: string } | undefined;
    return data?.error || data?.message || fallback;
  }
  return fallback;
};
