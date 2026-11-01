import { ApiError } from './api.js';

export function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', abort, { once: true });
  });
}

export async function pollAttempt(api, initial, { signal, onUpdate, sleep = wait, now = Date.now }) {
  let attempt = initial;
  const deadline = now() + 100000;
  onUpdate(attempt);
  while (['queued', 'running'].includes(attempt.status)) {
    if (now() >= deadline) throw new ApiError('POLL_TIMEOUT', 'Result checking timed out. Use Check status to resume without submitting again.');
    await sleep(1200, signal);
    signal?.throwIfAborted();
    attempt = await api.getAttempt(attempt.id, signal);
    onUpdate(attempt);
  }
  return attempt;
}
