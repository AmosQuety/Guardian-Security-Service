import { create } from 'zustand';
import type { SessionUser } from '../lib/api';

const TOKEN_KEY = 'guardian.token';
const USER_KEY = 'guardian.user';

const readUser = (): SessionUser | null => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
};

export interface LastSignIn {
  score: number | null;
  reasons: string[];
  verified: boolean;
}

interface AuthState {
  token: string | null;
  user: SessionUser | null;
  isAuthenticated: boolean;
  lastSignIn: LastSignIn | null;
  setAuth: (token: string, user: SessionUser, lastSignIn?: LastSignIn) => void;
  logout: () => void;
}

// Old builds stored the token under "token".
localStorage.removeItem('token');

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem(TOKEN_KEY),
  user: readUser(),
  isAuthenticated: Boolean(localStorage.getItem(TOKEN_KEY) && readUser()),
  lastSignIn: null,
  setAuth: (token, user, lastSignIn) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    set({ token, user, isAuthenticated: true, lastSignIn: lastSignIn ?? null });
  },
  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    set({ token: null, user: null, isAuthenticated: false, lastSignIn: null });
  },
}));
