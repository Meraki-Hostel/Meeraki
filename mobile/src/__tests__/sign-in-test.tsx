import { timeoutManager } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ExpoRoot, Stack } from 'expo-router';
import { Text } from 'react-native';
import RootLayout from '@/app/_layout';
import Index from '@/app/index';
import Login from '@/app/login';

/** Signing in must land on the role's home, not on an empty start screen. */

const mockLogin = jest.fn();
jest.mock('@/api/services', () => ({
  app: { config: async () => ({ minVersion: '0.0.0', latestVersion: '1.0.0', pushEnabled: false }) },
  auth: { login: (input: unknown) => mockLogin(input) },
  notifications: {},
}));
jest.mock('@/api/tokens', () => ({ tokens: { refreshToken: async () => null, pushToken: async () => null, clear: async () => undefined } }));
jest.mock('expo-notifications', () => ({ useLastNotificationResponse: () => null, AndroidImportance: {} }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const page = (text: string) => ({ default: () => <Text>{text}</Text> });
const files: Record<string, unknown> = {
  './_layout.tsx': { default: RootLayout },
  './index.tsx': { default: Index },
  './login.tsx': { default: Login },
  './student/_layout.tsx': { default: () => <Stack /> },
  './student/home.tsx': page('Student home'),
  './manager/_layout.tsx': { default: () => <Stack /> },
  './manager/today.tsx': page('Manager home'),
  './owner/_layout.tsx': { default: () => <Stack /> },
  './owner/dashboard.tsx': page('Owner home'),
};
// The other screens the root layout names; without them the router warns on every render.
for (const name of [
  'forgot-password', 'reset-password', 'invite/accept', 'notifications', 'search',
  'account/delete', 'account/profile', 'account/password', 'account/help',
]) files[`./${name}.tsx`] = page(name);
const context = Object.assign((id: string) => files[id], { keys: () => Object.keys(files), resolve: (id: string) => id, id: 'app' });

// The app keeps unused answers for 5 minutes. Without unref, that timer keeps the test process open.
const unref = <T,>(timer: T): T => { (timer as { unref?: () => void }).unref?.(); return timer; };
timeoutManager.setTimeoutProvider({
  setTimeout: (fn, ms) => unref(setTimeout(fn, ms)),
  clearTimeout: (t) => clearTimeout(t),
  setInterval: (fn, ms) => unref(setInterval(fn, ms)),
  clearInterval: (t) => clearInterval(t),
});

test.each([
  ['student', 'Resident', 'Student home'],
  ['manager', 'Manager / Warden', 'Manager home'],
  ['owner', 'Owner', 'Owner home'],
])('a %s lands on their home after signing in', async (role, chip, home) => {
  mockLogin.mockResolvedValue({ user: { id: 'u1', role, name: 'Asha', email: 'a@example.com' } });
  await render(<ExpoRoot context={context as never} location="/" />);
  await waitFor(() => expect(screen.getByText('Forgot password?')).toBeTruthy());
  await fireEvent.press(screen.getByText(chip));
  await fireEvent.changeText(screen.getByLabelText('Email or phone'), 'a@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret-1');
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
  await waitFor(() => expect(screen.getByText(home)).toBeTruthy());
  expect(mockLogin).toHaveBeenCalledWith({ role, identifier: 'a@example.com', password: 'secret-1' });
});
