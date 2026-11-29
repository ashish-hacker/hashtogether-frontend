import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import Room from './Room.jsx';

vi.mock('./Workspace.jsx', () => ({
  default: function MockWorkspace({ problem, roomName }) {
    const [code, setCode] = useState('my private code');
    return <section aria-label="Private workspace"><h2>{problem.title}</h2><p>{roomName}</p>
      <textarea aria-label="Private code" value={code} onChange={(event) => setCode(event.target.value)} /></section>;
  },
}));

function fixture() {
  const room = { id: 'room', name: 'Study group', visibility: 'private', ownerId: 'one',
    members: [{ uid: 'one', name: 'One' }, { uid: 'two', name: 'Two' }], problemId: 'duplicate-detection' };
  let handlers;
  const channel = { close: vi.fn(), reconnect: vi.fn(), send: vi.fn().mockResolvedValue({ id: 'message', name: 'One', text: 'Try a set', createdAt: 1 }) };
  const api = {
    getRoom: vi.fn().mockResolvedValue(room),
    listProblems: vi.fn().mockResolvedValue({ problems: [{ id: 'duplicate-detection', title: 'Duplicate Detection' }, { id: 'two-sum', title: 'Two Sum' }] }),
    getProblem: vi.fn().mockImplementation(async (id) => ({ id, title: id === 'two-sum' ? 'Two Sum' : 'Duplicate Detection' })),
    openRoomChannel: vi.fn((_id, callbacks) => { handlers = callbacks; callbacks.onStatus('Connected'); return channel; }),
    selectRoomProblem: vi.fn().mockResolvedValue({ ...room, problemId: 'two-sum' }),
  };
  return { api, room, channel, callbacks: () => handlers };
}

it('displays actual chat and confirmed sends; disconnects on exit without exposing another learner code', async () => {
  const user = userEvent.setup();
  const { api, channel, callbacks } = fixture();
  const { unmount } = render(<Room api={api} roomId="room" uid="one" theme="light" onExit={vi.fn()} />);
  await screen.findByRole('heading', { name: 'Duplicate Detection' });
  await user.type(screen.getByLabelText('Your message'), 'Try a set');
  await user.click(screen.getByRole('button', { name: 'Send message' }));
  expect(await screen.findByText('Try a set')).toBeInTheDocument();
  expect(channel.send).toHaveBeenCalledWith('Try a set');
  act(() => callbacks().onMessage({ id: 'other', name: 'Two', text: '<script>literal text</script>', createdAt: 2 }));
  act(() => callbacks().onHistory([{ id: 'message', name: 'One', text: 'Try a set', createdAt: 1 }]));
  expect(screen.getByText('<script>literal text</script>')).toBeInTheDocument();
  expect(screen.getAllByLabelText('Private code')).toHaveLength(1);
  unmount();
  expect(channel.close).toHaveBeenCalled();
});

it('notifies about a group problem change without silently discarding private code', async () => {
  const user = userEvent.setup();
  const { api, room, callbacks } = fixture();
  render(<Room api={api} roomId="room" uid="two" onExit={vi.fn()} />);
  await screen.findByRole('heading', { name: 'Duplicate Detection' });
  expect(screen.getByLabelText('Group problem')).toBeDisabled();
  act(() => callbacks().onRoom({ ...room, problemId: 'two-sum' }));
  expect(screen.getByLabelText('Private code')).toHaveValue('my private code');
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  await user.click(screen.getByRole('button', { name: 'Open the selected group problem' }));
  await screen.findByRole('heading', { name: 'Two Sum' });
  expect(api.getProblem).toHaveBeenLastCalledWith('two-sum');
});
