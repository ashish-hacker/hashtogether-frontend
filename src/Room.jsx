import { useEffect, useRef, useState } from 'react';
import Workspace from './Workspace.jsx';

function invitationLink(code) {
  const link = new URL(window.location.href);
  link.search = '';
  link.hash = '';
  link.searchParams.set('invite', code);
  return link.toString();
}

function mergeMessages(before, incoming) {
  return [...new Map([...before, ...incoming].map((item) => [item.id, item])).values()]
    .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)).slice(-100);
}

export default function Room({ api, uid, roomId, initialInvite = '', theme, onExit }) {
  const [room, setRoom] = useState(null);
  const [problem, setProblem] = useState(null);
  const [course, setCourse] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('Connecting');
  const [error, setError] = useState('');
  const [chatError, setChatError] = useState('');
  const [invite, setInvite] = useState(initialInvite);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [reload, setReload] = useState(0);
  const channel = useRef(null);
  function addMessage(message) {
    setMessages((before) => mergeMessages(before, [message]));
  }
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([api.getRoom(roomId, controller.signal), api.listProblems(controller.signal)]).then(async ([data, sequence]) => {
      const selected = await api.getProblem(data.problemId, controller.signal);
      if (controller.signal.aborted) return;
      setRoom(data);
      setCourse(sequence);
      setProblem(selected);
      channel.current = api.openRoomChannel(roomId, {
        onRoom: setRoom,
        onHistory: (history) => setMessages((before) => mergeMessages(before, history)),
        onMessage: addMessage,
        onStatus: (value) => { setStatus(value); if (value === 'Connected') setChatError(''); },
        onError: (message) => { setChatError(message); setStatus('Disconnected'); },
        onRemoved: () => {
          setRoom(null); setProblem(null); setMessages([]);
          setError('Your membership ended. Return home to join another room.');
          channel.current?.close();
        },
      });
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => { controller.abort(); channel.current?.close(); channel.current = null; };
  }, [api, roomId, reload]);

  async function act(operation) {
    setBusy(true); setError('');
    try { await operation(); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  async function send(event) {
    event.preventDefault();
    setSending(true); setChatError('');
    try {
      addMessage(await channel.current.send(text));
      setText('');
    } catch (failure) { setChatError(failure.message); }
    finally { setSending(false); }
  }
  return (
    <div className="room-page">
      <section className="card room-banner">
        <div className="panel-heading"><h1>{room?.name ?? 'Group room'}</h1><button onClick={onExit} disabled={busy}>Return home (stay a member)</button></div>
        {error && <p className="error" role="alert">{error}</p>}
        {!room && !error && <p role="status">Opening room...</p>}
        {!room && error && <button onClick={() => { setError(''); setReload((value) => value + 1); }}>Retry room</button>}
        {room && <>
          <p>{room.visibility === 'private' ? 'Invite-only' : 'Public'} / {room.members.length} of 3 learners / Host: {room.members.find((member) => member.uid === room.ownerId)?.name}</p>
          <p className="muted">Explain your approach, ask questions, and compare ideas. Avoid posting complete solutions. Each learner writes and submits their own code.</p>
          <div className="room-actions">
            <label htmlFor="group-problem">Group problem</label>
            <select id="group-problem" value={room.problemId} disabled={busy || uid !== room.ownerId}
              onChange={(event) => act(async () => setRoom(await api.selectRoomProblem(roomId, event.target.value)))}>
              {course?.problems.map((item) => <option key={item.id} value={item.id}>{item.order}. {item.title}</option>)}
            </select>
            {uid === room.ownerId && <button disabled={busy} onClick={() => act(async () => setInvite((await api.createInvite(roomId)).invite))}>Create a new invite</button>}
            <button disabled={busy} onClick={() => {
              if (window.confirm('Leave this room? If you are the host, another member becomes host. An empty room closes.')) act(async () => { await api.leaveRoom(roomId); onExit(); });
            }}>Leave room</button>
          </div>
          {invite && <div className="invite-details"><label htmlFor="invite-link">Share this invite link</label><input id="invite-link" readOnly value={invitationLink(invite)} onFocus={(event) => event.target.select()} /><p className="muted">New invites replace older codes. Recipients must sign in. Anyone with a valid private invite can join until the room is full.</p></div>}
          {(!problem || problem.id !== room.problemId) && <button className="primary" disabled={busy} onClick={() => {
            if (problem && !window.confirm('Switch to the group problem? Your current code is not saved.')) return;
            act(async () => setProblem(await api.getProblem(room.problemId)));
          }}>Open the selected group problem</button>}
        </>}
      </section>
      {room && <div className="room-layout">
        <div>{problem && <Workspace key={problem.id} problem={problem} api={api} theme={theme} roomName={room.name} onBack={() => setProblem(null)} />}</div>
        <section className="card chat-panel" aria-label="Group chat">
          <div className="panel-heading"><h2>Approach chat</h2><span role="status">{status}</span></div>
          <p className="muted">Members: {room.members.map((member) => member.name).join(', ')}</p>
          {chatError && <p className="error" role="alert">{chatError}</p>}
          {status !== 'Connected' && <button onClick={() => { setChatError(''); channel.current?.reconnect(); }}>Reconnect chat</button>}
          <div className="chat-log" role="log" aria-label="Room messages" aria-live="polite" aria-relevant="additions">
            {!messages.length && <p className="muted">No messages yet. Explain how you would approach this problem.</p>}
            {messages.map((message) => <article className="chat-message" key={message.id}><strong>{message.name}</strong><p>{message.text}</p></article>)}
          </div>
          <form onSubmit={send}>
            <label htmlFor="chat-message">Your message</label>
            <textarea id="chat-message" required maxLength={1000} value={text} disabled={sending} onChange={(event) => setText(event.target.value)} />
            <button type="submit" className="primary" disabled={status !== 'Connected' || sending || !text.trim()}>Send message</button>
          </form>
          <p className="muted">Messages persist; the latest 100 load on reconnect. If a send times out, check history before resending.</p>
        </section>
      </div>}
    </div>
  );
}
