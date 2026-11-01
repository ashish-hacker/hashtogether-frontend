export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function createApiClient(baseUrl, user, fetchImpl = fetch) {
  async function request(path, { signal, body } = {}, refresh = false) {
    let token;
    try {
      token = await user.getIdToken(refresh);
    } catch {
      throw new ApiError('AUTH_UNAVAILABLE', 'Your session could not be refreshed. Sign out and sign in again.');
    }
    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ApiError('NETWORK_ERROR', 'The API could not be reached. Check your connection or wait for the backend to start.');
    }
    if (response.status === 401 && !refresh) return request(path, { signal, body }, true);
    let data;
    try {
      data = await response.json();
    } catch {
      throw new ApiError('INVALID_RESPONSE', 'The API returned an unreadable response.');
    }
    if (!response.ok) throw new ApiError(data.error?.code ?? 'API_ERROR', data.error?.message ?? `The request failed (HTTP ${response.status}).`);
    return data;
  }
  return {
    listProblems: (signal) => request('/api/problems', { signal }),
    getProblem: (id, signal) => request(`/api/problems/${encodeURIComponent(id)}`, { signal }),
    startAttempt: (input, signal) => request('/api/attempts', { body: input, signal }),
    getAttempt: (id, signal) => request(`/api/attempts/${encodeURIComponent(id)}`, { signal }),
  };
}
