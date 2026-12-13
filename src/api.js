import { openRoomChannel } from './room-channel.js';

export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function createApiClient(baseUrl, user, fetchImpl = fetch) {
  async function request(path, { signal, body } = {}, refresh = false, retried = false) {
    signal?.throwIfAborted();
    const retryRead = !body && !retried;
    let token;
    try {
      token = await user.getIdToken(refresh);
    } catch {
      throw new ApiError('AUTH_UNAVAILABLE', 'Your session could not be refreshed. Sign out and sign in again.');
    }
    signal?.throwIfAborted();
    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(!body && !retried ? 60000 : 15000)]),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      if (retryRead) return request(path, { signal, body }, refresh, true);
      throw new ApiError('NETWORK_ERROR', body
        ? 'The API response could not be confirmed. Your request may already have been saved. Check the current status before trying again.'
        : 'The API could not be reached after retrying. Check your connection, then retry loading. The backend may still be starting.');
    }
    if (response.status === 401 && !refresh) return request(path, { signal, body }, true, retried);
    const unavailable = [502, 503, 504].includes(response.status);
    if (unavailable && retryRead) return request(path, { signal, body }, refresh, true);
    const unavailableMessage = `The backend is temporarily unavailable (HTTP ${response.status}). Wait a moment, then retry loading. If this continues, contact the study researcher.`;
    let data;
    try {
      data = await response.json();
    } catch {
      if (signal?.aborted) signal.throwIfAborted();
      if (unavailable) throw new ApiError('SERVICE_UNAVAILABLE', unavailableMessage);
      throw new ApiError('INVALID_RESPONSE', 'The API returned an unreadable response.');
    }
    if (!response.ok) throw new ApiError(data?.error?.code ?? (unavailable ? 'SERVICE_UNAVAILABLE' : 'API_ERROR'),
      data?.error?.message ?? (unavailable ? unavailableMessage : `The request failed (HTTP ${response.status}).`));
    return data;
  }
  return {
    listProblems: (signal) => request('/api/problems', { signal }),
    getProblem: (id, signal) => request(`/api/problems/${encodeURIComponent(id)}`, { signal }),
    startAttempt: (input, signal) => request('/api/attempts', { body: input, signal }),
    getAttempt: (id, signal) => request(`/api/attempts/${encodeURIComponent(id)}`, { signal }),
    getLearning: (id, signal) => request(`/api/learning/${encodeURIComponent(id)}`, { signal }),
    savePlan: (id, body) => request(`/api/learning/${encodeURIComponent(id)}/plan`, { body }),
    revealHint: (id, tier) => request(`/api/learning/${encodeURIComponent(id)}/hints`, { body: { tier } }),
    saveReflection: (id, body) => request(`/api/learning/${encodeURIComponent(id)}/reflection`, { body }),
    listRooms: (signal) => request('/api/rooms', { signal }),
    listMyRooms: (signal) => request('/api/rooms/mine', { signal }),
    createRoom: (body) => request('/api/rooms', { body }),
    joinRoom: (body) => request('/api/rooms/join', { body }),
    getRoom: (id, signal) => request(`/api/rooms/${encodeURIComponent(id)}`, { signal }),
    leaveRoom: (id) => request(`/api/rooms/${encodeURIComponent(id)}/leave`, { body: {} }),
    selectRoomProblem: (id, problemId) => request(`/api/rooms/${encodeURIComponent(id)}/problem`, { body: { problemId } }),
    createInvite: (id) => request(`/api/rooms/${encodeURIComponent(id)}/invite`, { body: {} }),
    openRoomChannel: (id, handlers) => openRoomChannel(baseUrl, user, id, handlers),
    getStudy: (signal) => request('/api/study', { signal }),
    enrollStudy: (body) => request('/api/study/enroll', { body }),
    advanceStudy: (body) => request('/api/study/advance', { body }),
    finishStudy: (body) => request('/api/study/exit', { body }),
    withdrawStudy: () => request('/api/study/withdraw', { body: {} }),
    exportStudy: (research = false) => request(research ? '/api/study/research/export' : '/api/study/export'),
    rateStudy: (body) => request('/api/study/research/rubric', { body }),
    connectAi: (body, signal) => request('/api/ai/connect', { body, signal }),
    analyzeAi: (body, signal) => request('/api/ai/analyze', { body, signal }),
    forStudy: (sessionId) => {
      const learningPath = `/api/study/learning/${encodeURIComponent(sessionId)}`;
      return {
        startAttempt: (input, signal) => request('/api/attempts', { body: { ...input, studySessionId: sessionId }, signal }),
        getAttempt: (id, signal) => request(`/api/attempts/${encodeURIComponent(id)}`, { signal }),
        getLearning: (id, signal) => request(`${learningPath}/${encodeURIComponent(id)}`, { signal }),
        savePlan: (id, body) => request(`${learningPath}/${encodeURIComponent(id)}/plan`, { body }),
        revealHint: (id, tier) => request(`${learningPath}/${encodeURIComponent(id)}/hints`, { body: { tier } }),
        saveReflection: (id, body) => request(`${learningPath}/${encodeURIComponent(id)}/reflection`, { body }),
      };
    },
  };
}
