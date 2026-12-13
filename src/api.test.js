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

  it('binds study learning and execution to the session without changing ordinary practice calls', async () => {
    const user = { getIdToken: vi.fn().mockResolvedValue('token') };
    const fetcher = vi.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({}) });
    const api = createApiClient('https://api.example', user, fetcher);
    const study = api.forStudy('session-id');
    await study.savePlan('first-unique-character', { restatement: 'Task', plan: 'Count' });
    expect(fetcher.mock.lastCall[0]).toBe('https://api.example/api/study/learning/session-id/first-unique-character/plan');
    await study.startAttempt({ problemId: 'first-unique-character', source: 'print(0)', mode: 'submit' });
    expect(JSON.parse(fetcher.mock.lastCall[1].body).studySessionId).toBe('session-id');
    await api.startAttempt({ problemId: 'duplicate-detection', source: 'print(False)', mode: 'samples' });
    expect(JSON.parse(fetcher.mock.lastCall[1].body)).not.toHaveProperty('studySessionId');
    await api.exportStudy(true);
    expect(fetcher.mock.lastCall[0]).toBe('https://api.example/api/study/research/export');
  });

  it('allows a slow cold-start read to finish beyond the old 15-second deadline', async () => {
    vi.useFakeTimers();
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(new DOMException('Timed out', 'TimeoutError')), ms);
      return controller.signal;
    });
    try {
      const fetcher = vi.fn((_url, { signal }) => new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        setTimeout(() => resolve({ status: 200, ok: true, json: async () => ({ session: null }) }), 23000);
      }));
      const pending = createApiClient('https://api.example', { getIdToken: async () => 'token' }, fetcher).getStudy();
      await vi.advanceTimersByTimeAsync(23000);
      expect(await pending).toEqual({ session: null });
      expect(timeout).toHaveBeenCalledWith(60000);
      expect(fetcher).toHaveBeenCalledTimes(1);
    } finally {
      timeout.mockRestore();
      vi.useRealTimers();
    }
  });

  it.each([502, 503, 504])('recovers once from an HTTP %i gateway response before parsing HTML as JSON', async (status) => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ status, ok: false, json: async () => { throw new SyntaxError('HTML'); } })
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({ problems: [] }) });
    expect(await createApiClient('https://api.example', { getIdToken: async () => 'token' }, fetcher).listProblems()).toEqual({ problems: [] });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it.each(['HTML', null])('bounds read retries and explains an unavailable gateway with body %s', async (body) => {
    const fetcher = vi.fn().mockResolvedValue({ status: 503, ok: false, json: async () => {
      if (body === 'HTML') throw new SyntaxError('HTML');
      return body;
    } });
    await expect(createApiClient('https://api.example', { getIdToken: async () => 'token' }, fetcher).getStudy())
      .rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', message: expect.stringContaining('HTTP 503') });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('recovers once from a timed-out read but never repeats an uncertain submission or AI request', async () => {
    const user = { getIdToken: async () => 'token' };
    const fetcher = vi.fn().mockRejectedValueOnce(new DOMException('Timed out', 'TimeoutError'))
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => ({}) });
    await createApiClient('https://api.example', user, fetcher).getLearning('task');
    expect(fetcher).toHaveBeenCalledTimes(2);
    for (const operation of ['startAttempt', 'analyzeAi', 'savePlan']) {
      const offline = vi.fn().mockRejectedValue(new Error('offline'));
      const api = createApiClient('https://api.example', user, offline);
      await expect(operation === 'savePlan' ? api.savePlan('task', {}) : api[operation]({ problemId: 'task' }))
        .rejects.toMatchObject({ code: 'NETWORK_ERROR', message: expect.stringContaining('may already have been saved') });
      expect(offline).toHaveBeenCalledTimes(1);
    }
    const unavailable = vi.fn().mockResolvedValue({
      status: 503, ok: false, json: async () => ({ error: { code: 'RUNNER_UNAVAILABLE', message: 'Runner unavailable.' } }),
    });
    await expect(createApiClient('https://api.example', user, unavailable).startAttempt({}))
      .rejects.toMatchObject({ code: 'RUNNER_UNAVAILABLE' });
    expect(unavailable).toHaveBeenCalledTimes(1);
  });

  it('does not retry cancelled reads or ordinary application errors', async () => {
    const controller = new AbortController();
    const fetcher = vi.fn((_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }));
    const api = createApiClient('https://api.example', { getIdToken: async () => 'token' }, fetcher);
    const pending = api.getStudy(controller.signal);
    await Promise.resolve();
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const missing = vi.fn().mockResolvedValue({
      status: 404, ok: false, json: async () => ({ error: { code: 'NOT_FOUND', message: 'Not found.' } }),
    });
    await expect(createApiClient('https://api.example', { getIdToken: async () => 'token' }, missing).getProblem('missing'))
      .rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(missing).toHaveBeenCalledTimes(1);
  });
});
