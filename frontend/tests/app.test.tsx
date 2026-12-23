import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosResponse } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/lib/api')>();
  return { ...actual, api: { get: vi.fn(), post: vi.fn() } };
});

import { api } from '../src/lib/api';
import App from '../src/App';
import { useAuthStore } from '../src/store/useAuthStore';

const get = api.get as unknown as ReturnType<typeof vi.fn>;
const post = api.post as unknown as ReturnType<typeof vi.fn>;

const ok = (data: unknown) => Promise.resolve({ data } as AxiosResponse);
const fail = (status: number, data: unknown) =>
  Promise.reject(new AxiosError('Request failed', String(status), undefined, undefined, { status, data } as AxiosResponse));

const profile = {
  id: 1,
  username: 'amos',
  email: 'amos@example.com',
  role: 'USER',
  usualCity: 'Kampala',
  usualCountry: 'UG',
  lastLoginAt: new Date().toISOString(),
  trustedDeviceCount: 1,
};

const routeGets = (routes: Record<string, unknown>) =>
  get.mockImplementation((url: string) => (url in routes ? ok(routes[url]) : fail(404, { error: 'Not Found' })));

const signIn = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText('Username'), 'amos');
  await user.type(screen.getByLabelText('Password'), 'long-password-1');
  // Wait for the fingerprint to be ready before submitting.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled());
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
};

beforeEach(() => {
  useAuthStore.getState().logout();
});

describe('sign-in flow', () => {
  it('runs the step-up challenge and lands on the account page', async () => {
    routeGets({ '/config': { demoMode: true }, '/me': profile });
    post.mockImplementation((url: string, body: Record<string, unknown>) => {
      if (url === '/login') {
        expect(body.deviceHash).toMatch(/^[a-f0-9]{64}$/);
        return ok({
          action: 'CHALLENGE',
          score: 65,
          reasons: ['First sign-in: no usual location or trusted device yet'],
          challengeId: '11111111-1111-4111-8111-111111111111',
          expiresAt: new Date(Date.now() + 600_000).toISOString(),
          message: 'This is your first sign-in on Guardian.',
          demoCode: '424242',
        });
      }
      if (url === '/challenge/verify') {
        expect(body).toEqual({ challengeId: '11111111-1111-4111-8111-111111111111', code: '424242' });
        return ok({ action: 'ALLOW', token: 'jwt', user: { id: 1, username: 'amos', role: 'USER' } });
      }
      return fail(404, {});
    });

    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByText('Demo: simulate an attack')).toBeInTheDocument();

    await signIn(user);

    expect(await screen.findByText('Check your email')).toBeInTheDocument();
    expect(screen.getByText('424242')).toBeInTheDocument();
    expect(screen.getByText('Trust score: 65/100')).toBeInTheDocument();

    const verifyButton = screen.getByRole('button', { name: 'Verify and continue' });
    expect(verifyButton).toBeDisabled();
    await user.type(screen.getByLabelText('Verification code'), '42a4242');
    expect(screen.getByLabelText('Verification code')).toHaveValue('424242');
    await user.click(verifyButton);

    expect(await screen.findByText('Welcome, amos', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText('Kampala, UG')).toBeInTheDocument();
    expect(localStorage.getItem('guardian.token')).toBe('jwt');
  });

  it('explains a blocked sign-in', async () => {
    routeGets({ '/config': { demoMode: false } });
    post.mockImplementation(() =>
      fail(403, {
        action: 'BLOCK',
        score: 10,
        reasons: ['Sign-in from GB, usual country is UG'],
        message: 'A sign-in from London, GB was blocked for security reasons. If this was you, please contact support.',
      })
    );

    const user = userEvent.setup();
    render(<App />);
    await signIn(user);

    expect(await screen.findByText(/was blocked for security reasons/)).toBeInTheDocument();
    expect(screen.getByText('Trust score: 10/100')).toBeInTheDocument();
    expect(screen.getByText('Sign-in from GB, usual country is UG')).toBeInTheDocument();
    expect(screen.queryByText('Demo: simulate an attack')).not.toBeInTheDocument();
  });

  it('shows the server message for wrong credentials', async () => {
    routeGets({ '/config': { demoMode: false } });
    post.mockImplementation(() => fail(401, { error: 'Invalid username or password' }));
    const user = userEvent.setup();
    render(<App />);
    await signIn(user);
    expect(await screen.findByText('Invalid username or password')).toBeInTheDocument();
  });

  it('registers with an email, then signs in', async () => {
    routeGets({ '/config': { demoMode: false } });
    post.mockImplementation((url: string) =>
      url === '/register' ? ok({ message: 'Account created.' }) : ok({ action: 'CHALLENGE', score: 65, challengeId: 'c', message: 'Check' })
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('tab', { name: 'Create account' }));
    await user.type(screen.getByLabelText('Username'), 'amos');
    await user.type(screen.getByLabelText('Email'), 'amos@example.com');
    await user.type(screen.getByLabelText('Password'), 'long-password-1');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/register', { username: 'amos', email: 'amos@example.com', password: 'long-password-1' })
    );
    await waitFor(() => expect(post).toHaveBeenCalledWith('/login', expect.objectContaining({ username: 'amos' })), { timeout: 3000 });
  });
});

describe('audit dashboard', () => {
  it('is closed to accounts that are not admins', async () => {
    routeGets({ '/config': { demoMode: false }, '/me': profile });
    useAuthStore.getState().setAuth('jwt', { id: 1, username: 'amos', role: 'USER' });
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Audit' }));
    expect(screen.getByText('Admins only')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('/admin/logs', expect.anything());
  });

  it('shows attempts, reasons and stats to an admin, and filters by outcome', async () => {
    const entry = {
      id: 7,
      user: { username: 'amos' },
      usernameAttempted: 'amos',
      ipAddress: '81.2.69.160',
      attemptCity: 'London',
      attemptCountry: 'GB',
      localHour: 3,
      deviceHash: 'b'.repeat(64),
      wasTrustedDevice: false,
      trustScore: 10,
      actionTaken: 'BLOCK',
      signals: [{ code: 'COUNTRY_MISMATCH', message: 'Sign-in from GB, usual country is UG', penalty: 50 }],
      challengeStatus: null,
      createdAt: new Date().toISOString(),
    };
    const stats = { total: 1, byAction: { ALLOW: 0, CHALLENGE: 0, BLOCK: 1, DENIED: 0, LOCKED: 0 } };
    routeGets({
      '/config': { demoMode: false },
      '/me': { ...profile, role: 'ADMIN' },
      '/admin/logs': { items: [entry], nextCursor: null },
      '/admin/stats': { allTime: stats, last24h: stats },
    });
    useAuthStore.getState().setAuth('jwt', { id: 1, username: 'amos', role: 'ADMIN' });

    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Audit' }));

    const table = await screen.findByRole('table');
    expect(within(table).getByText('London, GB')).toBeInTheDocument();
    expect(within(table).getByText(/Sign-in from GB, usual country is UG/)).toBeInTheDocument();
    expect(within(table).getByText('10/100')).toBeInTheDocument();
    expect(screen.getByText('Stopped as high risk')).toBeInTheDocument();

    await user.click(within(screen.getByRole('group', { name: 'Filter by outcome' })).getByRole('button', { name: 'BLOCK' }));
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/admin/logs', { params: { limit: 50, action: 'BLOCK' } })
    );
  });
});
