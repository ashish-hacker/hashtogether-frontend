import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, expect, it, vi } from 'vitest';
import Home from './Home.jsx';

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true, value() { this.setAttribute('open', ''); },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true, value() { this.removeAttribute('open'); this.dispatchEvent(new Event('close')); },
  });
});

it('offers solo practice and a single hash maps/sets learning category', async () => {
  const user = userEvent.setup();
  const onSolo = vi.fn();
  const onSelectPath = vi.fn();
  render(<Home onSolo={onSolo} onSelectPath={onSelectPath} />);
  await user.click(screen.getByRole('button', { name: 'Try solo' }));
  expect(onSolo).toHaveBeenCalledOnce();
  expect(screen.getByRole('heading', { name: 'Hash maps & sets' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Explore path' }));
  expect(onSelectPath).toHaveBeenCalledOnce();
});

it('previews private/public creation without presenting room creation as functional', async () => {
  const user = userEvent.setup();
  render(<Home onSolo={vi.fn()} onSelectPath={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Create a room' }));
  expect(screen.getByRole('dialog', { name: 'Create a coding room' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /Private \/ invite only/ })).toBeChecked();
  await user.type(screen.getByLabelText('Room name'), 'My study room');
  await user.click(screen.getByRole('radio', { name: /Public room/ }));
  expect(screen.getByText(/Public rooms will appear/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Create room.*coming soon/ })).toBeDisabled();
  expect(screen.getByText(/Nothing entered here is saved/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close room setup' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('previews invite joining and public discovery without inventing available rooms', async () => {
  const user = userEvent.setup();
  render(<Home onSolo={vi.fn()} onSelectPath={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Join a room' }));
  expect(screen.getByLabelText('Invite link or room code')).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: /Find a public room/ }));
  expect(screen.queryByLabelText('Invite link or room code')).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'No public room directory yet' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Join room.*coming soon/ })).toBeDisabled();
});
