import { io } from 'socket.io-client';

export function openRoomChannel(baseUrl, user, roomId, handlers) {
  const socket = io(baseUrl, {
    autoConnect: false,
    auth: (callback) => {
      user.getIdToken().then((token) => callback({ token })).catch(() => {
        handlers.onError('Your session could not be refreshed. Sign in again.');
        callback({});
      });
    },
  });
  const request = (event, input) => new Promise((resolve, reject) => {
    socket.timeout(15000).emit(event, input, (timeout, response) => {
      if (timeout) return reject(new Error('Chat did not confirm this request. Reconnect to check history before resending.'));
      if (response?.error) {
        if (response.error.code === 'AUTH_INVALID') socket.disconnect().connect();
        return reject(new Error(response.error.message));
      }
      if (!response?.data) return reject(new Error('Chat returned an unreadable response.'));
      resolve(response.data);
    });
  });
  socket.on('connect', () => {
    handlers.onStatus('Connecting');
    request('room:join', { roomId }).then((data) => {
      handlers.onRoom(data.room);
      handlers.onHistory(data.messages);
      handlers.onStatus('Connected');
    }).catch((error) => handlers.onError(error.message));
  });
  socket.on('disconnect', () => handlers.onStatus('Disconnected'));
  socket.on('connect_error', (error) => handlers.onError(error.message));
  socket.on('room:updated', handlers.onRoom);
  socket.on('room:message', handlers.onMessage);
  socket.on('room:error', (error) => handlers.onError(error.message));
  socket.on('room:removed', handlers.onRemoved);
  socket.connect();
  return {
    send: (text) => request('room:message', { roomId, text }),
    reconnect: () => socket.disconnect().connect(),
    close: () => { socket.removeAllListeners(); socket.disconnect(); },
  };
}
