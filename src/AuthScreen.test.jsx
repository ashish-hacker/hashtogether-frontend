import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import AuthScreen from './AuthScreen.jsx';

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  GoogleAuthProvider: class { constructor() { this.providerId = 'google.com'; } },
  OAuthProvider: class {
    constructor(providerId) { this.providerId = providerId; this.scopes = []; }
    addScope(scope) { this.scopes.push(scope); }
    setCustomParameters(parameters) { this.parameters = parameters; }
  },
}));

it('creates an email/password account and reports Firebase errors accessibly', async () => {
  const user = userEvent.setup();
  createUserWithEmailAndPassword.mockRejectedValue({ code: 'auth/email-already-in-use' });
  render(<AuthScreen auth={{}} />);
  await user.click(screen.getByRole('button', { name: 'New here? Create an account' }));
  await user.type(screen.getByLabelText('Email'), 'learner@example.com');
  await user.type(screen.getByLabelText('Password'), 'test-password');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('An account already exists');
  expect(createUserWithEmailAndPassword).toHaveBeenCalledWith({}, 'learner@example.com', 'test-password');
});

it('signs in using Firebase rather than a local authentication substitute', async () => {
  const user = userEvent.setup();
  signInWithEmailAndPassword.mockResolvedValue({});
  render(<AuthScreen auth={{}} />);
  await user.type(screen.getByLabelText('Email'), 'learner@example.com');
  await user.type(screen.getByLabelText('Password'), 'test-password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(signInWithEmailAndPassword).toHaveBeenCalledWith({}, 'learner@example.com', 'test-password');
});

it.each([['Google', 'google.com'], ['Apple', 'apple.com'], ['Microsoft', 'microsoft.com']])('uses Firebase OAuth for %s without requesting AI access', async (label, providerId) => {
  const user = userEvent.setup();
  signInWithPopup.mockResolvedValue({});
  render(<AuthScreen auth={{ name: 'configured-auth' }} />);
  await user.click(screen.getByRole('button', { name: `Continue with ${label}` }));
  const [auth, provider] = signInWithPopup.mock.lastCall;
  expect(auth).toEqual({ name: 'configured-auth' });
  expect(provider.providerId).toBe(providerId);
  if (providerId === 'apple.com') expect(provider.scopes).toEqual(['email', 'name']);
  if (providerId === 'microsoft.com') expect(provider.parameters.tenant).toBe('common');
});

it.each([
  ['auth/popup-blocked', 'Allow popups'],
  ['auth/operation-not-allowed', 'configure it in Firebase'],
  ['auth/account-exists-with-different-credential', 'Accounts are not automatically linked'],
])('surfaces %s without silently creating or merging accounts', async (code, message) => {
  const user = userEvent.setup();
  signInWithPopup.mockRejectedValue({ code });
  render(<AuthScreen auth={{}} />);
  await user.click(screen.getByRole('button', { name: 'Continue with Google' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled();
});
