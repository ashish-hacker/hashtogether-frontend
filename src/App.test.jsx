import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App.jsx';

const { api } = vi.hoisted(() => ({
  api: { listProblems: vi.fn(), getProblem: vi.fn(), listMyRooms: vi.fn(), getStudy: vi.fn() },
}));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth, next) => { next({ uid: 'learner', email: 'learner@example.com' }); return () => {}; },
  signOut: vi.fn(),
}));
vi.mock('./api.js', () => ({ createApiClient: () => api }));
vi.mock('./AuthScreen.jsx', () => ({ default: () => <p>Sign in</p> }));
vi.mock('./Workspace.jsx', () => ({
  default: ({ problem, theme, onBack }) => <section aria-label="Solver" data-theme={theme}><h1>{problem.title}</h1><button onClick={onBack}>Back to problems</button></section>,
}));

beforeEach(() => {
  window.localStorage.clear();
  api.listMyRooms.mockReset().mockResolvedValue({ rooms: [] });
  api.getStudy.mockReset().mockResolvedValue({ session: null, researcher: false, rubric: [] });
  api.listProblems.mockReset().mockResolvedValue({ problems: [
    { id: 'duplicate-detection', order: 1, title: 'Duplicate Detection', objective: 'Remember values.', available: true },
  ] });
  api.getProblem.mockReset().mockResolvedValue({ id: 'duplicate-detection', title: 'Duplicate Detection' });
});
afterEach(() => {
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
});

it('navigates home to solo categories to the existing solver and back', async () => {
  const user = userEvent.setup();
  render(<App auth={{}} apiUrl="https://api.example" />);
  expect(await screen.findByRole('heading', { name: 'A better approach starts here.' })).toBeInTheDocument();
  expect(api.listProblems).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Try solo' }));
  expect(screen.getByRole('heading', { name: 'Choose a learning path.' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Explore path' }));
  await user.click(await screen.findByRole('button', { name: 'Open problem' }));
  expect(await screen.findByRole('region', { name: 'Solver' })).toBeInTheDocument();
  expect(api.getProblem).toHaveBeenCalledWith('duplicate-detection');
  await user.click(screen.getByRole('button', { name: 'Back to problems' }));
  await user.click(screen.getByRole('button', { name: 'Back to learning paths' }));
  await user.click(screen.getByRole('button', { name: 'Back to home' }));
  expect(screen.getByRole('button', { name: 'Create a room' })).toBeInTheDocument();
});

it('provides a prominent direct study entry without enrolling or opening a practice task', async () => {
  const user = userEvent.setup();
  render(<App auth={{}} apiUrl="https://api.example" />);
  expect(await screen.findByRole('region', { name: 'Start or resume the study' })).toBeInTheDocument();
  expect(api.getStudy).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Enter the study' }));
  await screen.findByRole('heading', { name: 'Study information and consent' });
  expect(screen.getByRole('button', { name: 'Consent and start' })).toBeDisabled();
  expect(api.listProblems).not.toHaveBeenCalled();
  expect(api.getProblem).not.toHaveBeenCalled();
});

it('persists a theme selection across remounts and passes it into the solver', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<App auth={{}} apiUrl="https://api.example" />);
  await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(window.localStorage.getItem('hashtogether-theme')).toBe('dark');
  unmount();
  render(<App auth={{}} apiUrl="https://api.example" />);
  expect(screen.getByRole('button', { name: 'Switch to light theme' })).toHaveAttribute('aria-pressed', 'true');
  await user.click(screen.getByRole('button', { name: 'Explore path' }));
  await user.click(await screen.findByRole('button', { name: 'Open problem' }));
  expect(await screen.findByRole('region', { name: 'Solver' })).toHaveAttribute('data-theme', 'dark');
  await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
  expect(screen.getByRole('region', { name: 'Solver' })).toHaveAttribute('data-theme', 'light');
});

it('keeps the switch usable and notifies the learner if preference storage is blocked', async () => {
  const user = userEvent.setup();
  render(<App auth={{}} apiUrl="https://api.example" />);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError'); });
  await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
  expect(document.documentElement.dataset.theme).toBe('dark');
  expect(screen.getByRole('alert')).toHaveTextContent('could not save the preference');
});
