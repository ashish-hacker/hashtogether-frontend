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

function RoomDialog({ kind, onClose }) {
  const dialog = useRef(null);
  const [visibility, setVisibility] = useState('private');
  const [joinMode, setJoinMode] = useState('invite');
  const creating = kind === 'create';

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="room-dialog" aria-labelledby="room-dialog-title" aria-describedby="room-preview-note" onClose={onClose}>
      <div className="panel-heading">
        <h2 id="room-dialog-title">{creating ? 'Create a coding room' : 'Join a coding room'}</h2>
        <button className="dialog-close" aria-label="Close room setup" onClick={() => dialog.current.close()}>Close</button>
      </div>
      <p id="room-preview-note" className="preview-note"><strong>Setup preview</strong> — Group rooms, invites, and chat are coming soon. Nothing entered here is saved, and no room will be created or joined.</p>
      {creating ? (
        <>
          <label htmlFor="room-name">Room name</label>
          <input id="room-name" placeholder="e.g. Hash map study group" maxLength={60} />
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
          <p className="muted">{visibility === 'private' ? 'Private rooms will not appear in the public room list.' : 'Public rooms will appear in the discoverable room list.'} Rooms are planned for up to 3 learners.</p>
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
            <input id="room-invite" placeholder="Paste an invite link or enter a code" />
          </> : <div className="public-room-empty"><ModeIcon kind="create" /><h3>No public room directory yet</h3><p className="muted">Available rooms will appear here once group learning is enabled.</p></div>}
        </>
      )}
      <div className="dialog-actions">
        <button onClick={() => dialog.current.close()}>Back to home</button>
        <button className="primary" disabled>{creating ? 'Create room' : 'Join room'} — coming soon</button>
      </div>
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

export default function Home({ onSolo, onSelectPath }) {
  const [roomDialog, setRoomDialog] = useState(null);
  return (
    <main className="home">
      <section className="home-intro">
        <p className="eyebrow">Your problem-solving space</p>
        <h1>A better approach starts here.</h1>
        <p className="lead">Practice on your own, or make room for a different perspective. Choose how you want to learn.</p>
      </section>
      <section className="mode-grid" aria-label="Choose a practice mode">
        <article className="card mode-card solo-mode">
          <div className="mode-card-heading"><span className="mode-icon"><ModeIcon kind="solo" /></span><span className="badge">Ready to start</span></div>
          <h2>Go at your own pace.</h2>
          <p>Choose a learning path, work through problems, and test your ideas in a focused solo workspace.</p>
          <button className="primary" onClick={onSolo}>Try solo <span aria-hidden="true">→</span></button>
        </article>
        <article className="card mode-card">
          <div className="mode-card-heading"><span className="mode-icon"><ModeIcon kind="create" /></span><span className="badge neutral-badge">Coming soon</span></div>
          <h2>Bring your people.</h2>
          <p>Plan a private, invite-only study room or a public room where other learners can join.</p>
          <button onClick={() => setRoomDialog('create')}>Create a room <span aria-hidden="true">+</span></button>
        </article>
        <article className="card mode-card">
          <div className="mode-card-heading"><span className="mode-icon"><ModeIcon kind="join" /></span><span className="badge neutral-badge">Coming soon</span></div>
          <h2>Find your study group.</h2>
          <p>Use a room invite or discover a public group practicing the same problem-solving patterns.</p>
          <button onClick={() => setRoomDialog('join')}>Join a room <span aria-hidden="true">→</span></button>
        </article>
      </section>
      <LearningPaths onSelect={onSelectPath} />
      {roomDialog && <RoomDialog kind={roomDialog} onClose={() => setRoomDialog(null)} />}
    </main>
  );
}
