import { useEffect, useRef, useState } from 'react';

function ModeIcon({ kind }) {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === 'solo' ? <><path d="m8 5-6 7 6 7m8-14 6 7-6 7m-3-16-2 18" /></> :
        kind === 'create' ? <><circle cx="9" cy="7" r="3" /><path d="M2 21v-3a7 7 0 0 1 14 0v3m3-14v8m-4-4h8" /></> :
          <><path d="M10 4H4v16h6m3-12 4 4-4 4M8 12h13" /></>}
    </svg>
  );
}

function RoomDialog({ kind, api, onClose, onOpenRoom, initialInvite }) {
  const dialog = useRef(null);
  const [visibility, setVisibility] = useState('private');
  const [joinMode, setJoinMode] = useState('invite');
  const [name, setName] = useState('');
  const [alias, setAlias] = useState('');
  const [invite, setInvite] = useState(initialInvite ?? '');
  const [problemId, setProblemId] = useState('duplicate-detection');
  const [course, setCourse] = useState(null);
  const [rooms, setRooms] = useState(null);
  const [selectedRoom, setSelectedRoom] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const creating = kind === 'create';

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);
  useEffect(() => {
    if (!creating && joinMode !== 'public') return;
    const controller = new AbortController();
    const task = creating ? api.listProblems(controller.signal) : api.listRooms(controller.signal);
    task.then((data) => { if (!controller.signal.aborted) { if (creating) setCourse(data); else setRooms(data.rooms); } })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [api, creating, joinMode, reload]);
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      let code = invite.trim();
      if (!creating && joinMode === 'invite' && code.includes('://')) {
        code = new URL(code).searchParams.get('invite');
        if (!code) throw new Error('This link does not contain an invitation code.');
      }
      const result = creating ? await api.createRoom({ name, alias, visibility, problemId }) :
        await api.joinRoom(joinMode === 'invite' ? { alias, invite: code } : { alias, roomId: selectedRoom });
      onOpenRoom(creating ? { id: result.room.id, invite: result.invite } : { id: result.id });
    } catch (failure) { setError(failure.message); setBusy(false); }
  }

  return (
    <dialog ref={dialog} className="room-dialog" aria-labelledby="room-dialog-title" onClose={onClose} onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <div className="panel-heading">
        <h2 id="room-dialog-title">{creating ? 'Create a coding room' : 'Join a coding room'}</h2>
        <button className="dialog-close" disabled={busy} aria-label="Close room setup" onClick={() => dialog.current.close()}>Close</button>
      </div>
      <p className="muted">Rooms support up to three signed-in learners, persistent approach chat, and individual coding workspaces.</p>
      {error && <p className="error" role="alert">{error} <button type="button" onClick={() => { setError(''); setReload((value) => value + 1); }}>Retry loading</button></p>}
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label htmlFor="room-alias">Your display name in this room</label>
          <input id="room-alias" required maxLength={40} value={alias} onChange={(event) => setAlias(event.target.value)} />
      {creating ? (
        <>
          <label htmlFor="room-name">Room name</label>
          <input id="room-name" required placeholder="e.g. Hash map study group" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          <fieldset className="room-options">
            <legend>Who can join?</legend>
            <label className="room-choice">
              <input type="radio" name="visibility" value="private" checked={visibility === 'private'} onChange={() => setVisibility('private')} />
              <span><strong>Private / invite only</strong><small>Invite specific learners with a room link or code.</small></span>
            </label>
            <label className="room-choice">
              <input type="radio" name="visibility" value="public" checked={visibility === 'public'} onChange={() => setVisibility('public')} />
              <span><strong>Public room</strong><small>Let other learners discover and join your room.</small></span>
            </label>
          </fieldset>
          <p className="muted">{visibility === 'private' ? 'Private rooms do not appear in the public room list.' : 'Public rooms appear in the discoverable room list.'}</p>
          <label htmlFor="room-problem">Starting problem</label>
          <select id="room-problem" value={problemId} onChange={(event) => setProblemId(event.target.value)}>
            {course?.problems.map((problem) => <option key={problem.id} value={problem.id}>{problem.title}</option>)}
          </select>
          <div className="room-topic"><span className="badge">Learning path</span> Hash maps &amp; sets <span className="muted">/ Python</span></div>
        </>
      ) : (
        <>
          <fieldset className="room-options">
            <legend>How would you like to join?</legend>
            <label className="room-choice">
              <input type="radio" name="join-mode" checked={joinMode === 'invite'} onChange={() => setJoinMode('invite')} />
              <span><strong>Use an invite</strong><small>Join with a private room link or invitation code.</small></span>
            </label>
            <label className="room-choice">
              <input type="radio" name="join-mode" checked={joinMode === 'public'} onChange={() => setJoinMode('public')} />
              <span><strong>Find a public room</strong><small>Discover learners practicing the same topic.</small></span>
            </label>
          </fieldset>
          {joinMode === 'invite' ? <>
            <label htmlFor="room-invite">Invite link or room code</label>
            <input id="room-invite" required maxLength={1000} value={invite} onChange={(event) => setInvite(event.target.value)} placeholder="Paste an invite link or enter a code" />
          </> : <div className="public-room-list">
            {!rooms && !error && <p role="status">Loading public rooms...</p>}
            {rooms?.length === 0 && <p>No public rooms yet. Create one to start a group.</p>}
            {rooms?.map((room) => <label className="room-choice" key={room.id}><input type="radio" name="public-room" required value={room.id} checked={selectedRoom === room.id} disabled={room.members.length >= 3} onChange={() => setSelectedRoom(room.id)} /><span>{room.name}<small>{room.members.length}/3 learners {room.members.length >= 3 && '(full)'}</small></span></label>)}
          </div>}
        </>
      )}
      <div className="dialog-actions">
        <button type="button" onClick={() => dialog.current.close()}>Back to home</button>
        <button type="submit" className="primary" disabled={busy || !alias.trim() || (creating ? !name.trim() || !course : joinMode === 'invite' ? !invite.trim() : !selectedRoom)}>{busy ? 'Opening room...' : creating ? 'Create room' : 'Join room'}</button>
      </div>
        </fieldset>
      </form>
    </dialog>
  );
}

export function LearningPaths({ onSelect }) {
  return (
    <section className="learning-paths" aria-labelledby="learning-paths-title">
      <div className="section-heading">
        <div><p className="eyebrow">Build your toolkit</p><h2 id="learning-paths-title">Learning paths</h2></div>
        <p className="muted">Focused categories. One pattern at a time.</p>
      </div>
      <article className="card learning-path-card">
        <div className="path-art" aria-hidden="true"><span>{'{ }'}</span><div><span>key</span><span>value</span></div><div><span>seen</span><span>true</span></div></div>
        <div className="path-copy">
          <div className="path-tags"><span className="badge">Available now</span><span className="muted">Python / Foundations</span></div>
          <h3>Hash maps &amp; sets</h3>
          <p>Remember what you have seen, find complements, and count frequencies. Build from a warm-up toward applying the pattern in a new context.</p>
          <div className="path-skills"><span>Membership</span><span>Fast lookup</span><span>Frequency counting</span></div>
        </div>
        <button className="primary" onClick={onSelect}>Explore path</button>
      </article>
    </section>
  );
}

export default function Home({ api, onSolo, onSelectPath, onOpenRoom, onStudy }) {
  const initialInvite = new URLSearchParams(window.location.search).get('invite');
  const [roomDialog, setRoomDialog] = useState(initialInvite ? 'join' : null);
  const [rooms, setRooms] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.listMyRooms(controller.signal).then((data) => { if (!controller.signal.aborted) setRooms(data.rooms); })
      .catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [api, reload]);
  return (
    <main className="home">
      <section className="home-intro">
        <p className="eyebrow">Your problem-solving space</p>
        <h1>A better approach starts here.</h1>
        <p className="lead">Practice on your own, or make room for a different perspective. Choose how you want to learn.</p>
      </section>
      <section className="card study-invitation" aria-labelledby="study-entry-title">
        <div>
          <p className="eyebrow">Invited to evaluate HashTogether?</p>
          <h2 id="study-entry-title">Start or resume the study</h2>
          <p>Enter here for study information, consent, assigned tasks and surveys. Allow approximately 60 minutes and basic Python knowledge. Participation is optional; solo practice and rooms are separate from the study.</p>
        </div>
        <button className="primary" onClick={onStudy}>Enter the study</button>
      </section>
      <section className="mode-grid" aria-label="Choose a practice mode">
        <article className="card mode-card solo-mode">
          <div className="mode-card-heading"><span className="mode-icon"><ModeIcon kind="solo" /></span><span className="badge">Ready to start</span></div>
          <h2>Go at your own pace.</h2>
          <p>Choose a learning path, work through problems, and test your ideas in a focused solo workspace.</p>
          <button className="primary" onClick={onSolo}>Try solo <span aria-hidden="true">→</span></button>
        </article>
        <article className="card mode-card">
          <div className="mode-card-heading"><span className="mode-icon"><ModeIcon kind="create" /></span><span className="badge">Up to 3 learners</span></div>
          <h2>Bring your people.</h2>
          <p>Plan a private, invite-only study room or a public room where other learners can join.</p>
          <button onClick={() => setRoomDialog('create')}>Create a room <span aria-hidden="true">+</span></button>
        </article>
        <article className="card mode-card">
          <div className="mode-card-heading"><span className="mode-icon"><ModeIcon kind="join" /></span><span className="badge">Chat &amp; invites</span></div>
          <h2>Find your study group.</h2>
          <p>Use a room invite or discover a public group practicing the same problem-solving patterns.</p>
          <button onClick={() => setRoomDialog('join')}>Join a room <span aria-hidden="true">→</span></button>
        </article>
      </section>
      <section aria-label="Your rooms" className="your-rooms">
        <div className="panel-heading"><h2>Your rooms</h2><button onClick={() => { setError(''); setReload((value) => value + 1); }}>Refresh rooms</button></div>
        {error && <p className="error" role="alert">{error}</p>}
        {!rooms && !error && <p role="status">Loading your rooms...</p>}
        {rooms?.length === 0 && <p className="muted">Create or join a room to begin.</p>}
        {rooms?.map((room) => <article className="card problem-card" key={room.id}><div><h3>{room.name}</h3><p>{room.visibility} / {room.members.length} learners</p></div><button onClick={() => onOpenRoom({ id: room.id })}>Resume room</button></article>)}
      </section>
      <LearningPaths onSelect={onSelectPath} />
      {roomDialog && <RoomDialog kind={roomDialog} api={api} initialInvite={initialInvite} onOpenRoom={onOpenRoom} onClose={() => setRoomDialog(null)} />}
    </main>
  );
}
