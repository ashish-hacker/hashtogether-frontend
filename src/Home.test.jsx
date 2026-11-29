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

function fixture() {
  return {
    listMyRooms: vi.fn().mockResolvedValue({ rooms: [] }),
    listProblems: vi.fn().mockResolvedValue({ problems: [{ id: 'duplicate-detection', title: 'Duplicate Detection' }] }),
    listRooms: vi.fn().mockResolvedValue({ rooms: [] }),
    createRoom: vi.fn().mockResolvedValue({ room: { id: 'new-room' }, invite: 'new-room.code' }),
    joinRoom: vi.fn().mockResolvedValue({ id: 'joined-room' }),
  };
}

it('offers solo practice and a single hash maps/sets learning category', async () => {
  const user = userEvent.setup();
  const onSolo = vi.fn();
  const onSelectPath = vi.fn();
  render(<Home api={fixture()} onSolo={onSolo} onSelectPath={onSelectPath} />);
  await user.click(screen.getByRole('button', { name: 'Try solo' }));
  expect(onSolo).toHaveBeenCalledOnce();
  expect(screen.getByRole('heading', { name: 'Hash maps & sets' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Explore path' }));
  expect(onSelectPath).toHaveBeenCalledOnce();
});

it('creates a public or private room only after the API confirms creation', async () => {
  const user = userEvent.setup();
  const api = fixture();
  const onOpenRoom = vi.fn();
  render(<Home api={api} onOpenRoom={onOpenRoom} onSolo={vi.fn()} onSelectPath={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Create a room' }));
  expect(screen.getByRole('dialog', { name: 'Create a coding room' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /Private \/ invite only/ })).toBeChecked();
  await user.type(screen.getByLabelText('Your display name in this room'), 'Ash');
  await user.type(screen.getByLabelText('Room name'), 'My study room');
  await user.click(screen.getByRole('radio', { name: /Public room/ }));
  await user.click(screen.getByRole('button', { name: 'Create room' }));
  expect(api.createRoom).toHaveBeenCalledWith({ name: 'My study room', alias: 'Ash', visibility: 'public', problemId: 'duplicate-detection' });
  expect(onOpenRoom).toHaveBeenCalledWith({ id: 'new-room', invite: 'new-room.code' });
});

it('discovers actual public rooms and surfaces failed invite joining', async () => {
  const user = userEvent.setup();
  const api = fixture();
  api.joinRoom.mockRejectedValue(new Error('The room is full'));
  const onOpenRoom = vi.fn();
  render(<Home api={api} onOpenRoom={onOpenRoom} onSolo={vi.fn()} onSelectPath={vi.fn()} />);
  await user.click(screen.getByRole('button', { name: 'Join a room' }));
  expect(screen.getByLabelText('Invite link or room code')).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: /Find a public room/ }));
  expect(screen.queryByLabelText('Invite link or room code')).not.toBeInTheDocument();
  expect(await screen.findByText(/No public rooms yet/)).toBeInTheDocument();
  await user.click(screen.getByRole('radio', { name: /Use an invite/ }));
  await user.type(screen.getByLabelText('Your display name in this room'), 'Ash');
  await user.type(screen.getByLabelText('Invite link or room code'), 'https://hashtogether.example/?invite=room.code');
  await user.click(screen.getByRole('button', { name: 'Join room' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('The room is full');
  expect(api.joinRoom).toHaveBeenCalledWith({ alias: 'Ash', invite: 'room.code' });
  expect(onOpenRoom).not.toHaveBeenCalled();
});
