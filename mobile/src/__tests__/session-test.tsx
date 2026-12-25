import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { tokens } from '@/api/tokens';
import { SessionProvider, useSession } from '@/auth/session';

jest.mock('@/push/register', () => ({ registerForPush: jest.fn(async () => 'unavailable'), unregisterPush: jest.fn(async () => undefined) }));

const user = { id: 'u1', role: 'student', name: 'Test' };
const reply = (status: number, body?: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => { if (body === undefined) throw new Error('not JSON'); return body; },
});
const refreshed = reply(200, { data: { accessToken: 'NEW', refreshToken: 'R2' }, error: null });
const signedInAs = reply(200, { data: { user }, error: null });
const tooMany = reply(429, { data: null, error: { code: 'CONFLICT', message: 'Too many requests.' } });

const client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}><SessionProvider>{children}</SessionProvider></QueryClientProvider>
);

async function openApp(...replies: ReturnType<typeof reply>[]) {
  const queue = [...replies];
  globalThis.fetch = jest.fn(async () => {
    const next = queue.shift();
    if (!next) throw new Error('unexpected fetch');
    return next;
  }) as unknown as typeof fetch;
  await tokens.clear();
  await tokens.set({ refreshToken: 'R1' });
  return renderHook(() => useSession(), { wrapper });
}

test.each([
  ['a block page while refreshing', [reply(429)], 'R1'],
  ['the API rate limit while refreshing', [tooMany], 'R1'],
  ['the API rate limit while loading the user', [refreshed, tooMany], 'R2'],
])('opening the app during %s keeps the sign-in, and Try again recovers', async (_name, replies, kept) => {
  const { result } = await openApp(...replies, refreshed, signedInAs);
  await waitFor(() => expect(result.current.offline).toBe(true));
  expect(result.current.status).toBe('loading');
  await expect(tokens.refreshToken()).resolves.toBe(kept);

  await act(async () => { result.current.retry(); });
  await waitFor(() => expect(result.current.status).toBe('signedIn'));
  expect(result.current.offline).toBe(false);
});

test.each([
  ['a session the API refuses', [reply(401, { data: null, error: { code: 'UNAUTHENTICATED', message: 'Invalid or expired refresh token' } })]],
  ['an account not linked to a hostel', [refreshed, reply(403, { data: null, error: { code: 'FORBIDDEN', message: 'Not linked.' } })]],
])('opening the app with %s goes to sign-in', async (_name, replies) => {
  const { result } = await openApp(...replies);
  await waitFor(() => expect(result.current.status).toBe('signedOut'));
  await expect(tokens.refreshToken()).resolves.toBeNull();
});
