import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import AuthScreen from './AuthScreen.jsx';

vi.mock('firebase/auth', () => ({
  createUserWithEmailAndPassword: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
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
