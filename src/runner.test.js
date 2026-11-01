import { describe, expect, it, vi } from 'vitest';
import { pollAttempt, wait } from './runner.js';

describe('attempt polling', () => {
  it('reports queued, running and terminal results without starting another submission', async () => {
    const initial = { id: 'saved', status: 'queued' };
    const api = { getAttempt: vi.fn().mockResolvedValueOnce({ id: 'saved', status: 'running' }).mockResolvedValueOnce({ id: 'saved', status: 'passed' }) };
    const onUpdate = vi.fn();
    const result = await pollAttempt(api, initial, { onUpdate, sleep: async () => {} });
    expect(result.status).toBe('passed');
    expect(onUpdate.mock.calls.map(([attempt]) => attempt.status)).toEqual(['queued', 'running', 'passed']);
    expect(api.getAttempt).toHaveBeenCalledTimes(2);
  });

  it('stops with an explicit timeout and permits status-only resumption', async () => {
    let time = 0;
    const initial = { id: 'saved', status: 'running' };
    const api = { getAttempt: vi.fn().mockResolvedValue(initial) };
    await expect(pollAttempt(api, initial, { onUpdate: vi.fn(), now: () => time, sleep: async () => { time += 100001; } })).rejects.toMatchObject({ code: 'POLL_TIMEOUT' });
    expect(api.getAttempt).toHaveBeenCalledTimes(1);
  });

  it('cancels waits when the workspace is closed', async () => {
    const controller = new AbortController();
    const promise = wait(10000, controller.signal);
    controller.abort();
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
  });
});
