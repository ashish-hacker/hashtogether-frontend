import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from './api.js';

describe('authenticated API client', () => {
  it('refreshes once for an expired token and retries the authenticated request', async () => {
    const user = { getIdToken: vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('new') };
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ status: 401, ok: false })
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ problems: [] }) });
    expect(await createApiClient('https://api.example', user, fetcher).listProblems()).toEqual({ problems: [] });
    expect(user.getIdToken.mock.calls).toEqual([[false], [true]]);
    expect(fetcher.mock.calls[1][1].headers.Authorization).toBe('Bearer new');
  });

  it('does not retry forever and surfaces backend error messages', async () => {
    const user = { getIdToken: vi.fn().mockResolvedValue('token') };
    const fetcher = vi.fn().mockResolvedValue({
      status: 401, ok: false, json: async () => ({ error: { code: 'AUTH_INVALID', message: 'Sign in again.' } }),
    });
    await expect(createApiClient('https://api.example', user, fetcher).listProblems()).rejects.toMatchObject({ code: 'AUTH_INVALID', message: 'Sign in again.' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('posts only the learner input and surfaces network failures', async () => {
    const user = { getIdToken: vi.fn().mockResolvedValue('token') };
    const fetcher = vi.fn().mockResolvedValue({ status: 202, ok: true, json: async () => ({ id: 'attempt' }) });
    const input = { problemId: 'two-sum', source: 'print([])', mode: 'samples' };
    await createApiClient('https://api.example', user, fetcher).startAttempt(input);
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual(input);
    const offline = createApiClient('https://api.example', user, vi.fn().mockRejectedValue(new Error('offline')));
    await expect(offline.listProblems()).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
  });
});
