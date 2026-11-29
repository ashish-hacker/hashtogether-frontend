import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import AuthScreen from './AuthScreen.jsx';
import Workspace from './Workspace.jsx';
import Home, { LearningPaths } from './Home.jsx';
import { createApiClient } from './api.js';
import { authErrorMessage } from './auth-errors.js';
import { loadTheme, saveTheme } from './theme.js';
import Room from './Room.jsx';
import Study from './Study.jsx';
import AiProvider from './AiProvider.jsx';

function Course({ api, onBack, theme }) {
  const [course, setCourse] = useState(null);
  const [problem, setProblem] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api.listProblems(controller.signal).then(setCourse).catch((failure) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [api, reload]);

  async function select(id) {
    setLoading(true);
    setError('');
    try {
      setProblem(await api.getProblem(id));
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  if (problem) return <Workspace key={problem.id} problem={problem} api={api} theme={theme} onBack={() => setProblem(null)} />;
  return (
    <main className="course">
      <button className="text-button" onClick={onBack}>Back to learning paths</button>
      <p className="eyebrow">Learning paths / Solo practice</p>
      <h1>Hash maps &amp; sets</h1>
      <p className="lead">Start with a warm-up, then build toward transfer. Work at your own pace.</p>
      <p className="muted">Practice membership checks, complement lookups, and frequency counting in Python.</p>
      {error && <div className="error" role="alert">{error} <button onClick={() => { setError(''); setReload(reload + 1); }}>Retry loading</button></div>}
      {!course && !error && <p role="status">Loading problems...</p>}
      <div className="problem-list">
        {course?.problems.map((item) => (
          <article className={`card problem-card ${item.available ? '' : 'coming-soon'}`} key={item.id}>
            <span className="step-number">{item.order}</span>
            <div><h2>{item.title}</h2><p>{item.objective}</p></div>
            <button className={item.available ? 'primary' : ''} disabled={!item.available || loading} onClick={() => select(item.id)}>
              {item.available ? 'Open problem' : 'Coming soon'}
            </button>
          </article>
        ))}
      </div>
      {loading && <p role="status">Opening problem...</p>}
    </main>
  );
}

function LearnerHub({ api, theme, uid }) {
  const [view, setView] = useState('home');
  const [room, setRoom] = useState(null);
  const heading = useRef(null);
  useEffect(() => {
    if (view !== 'home') heading.current?.focus();
  }, [view]);

  if (room) return <Room api={api} uid={uid} roomId={room.id} initialInvite={room.invite} theme={theme} onExit={() => setRoom(null)} />;
  if (view === 'study') return <Study api={api} theme={theme} onBack={() => setView('home')} />;
  if (view === 'course') return <Course api={api} theme={theme} onBack={() => setView('paths')} />;
  if (view === 'paths') return (
    <main className="home">
      <button className="text-button" onClick={() => setView('home')}>Back to home</button>
      <p className="eyebrow">Solo practice</p>
      <h1 ref={heading} tabIndex={-1}>Choose a learning path.</h1>
      <p className="lead">Pick a pattern to practice, then work through its problem sequence at your own pace.</p>
      <LearningPaths onSelect={() => setView('course')} />
    </main>
  );
  return <><main className="study-entry"><button onClick={() => setView('study')}>Study / pilot &amp; researcher tools</button></main><Home api={api} onSolo={() => setView('paths')} onSelectPath={() => setView('course')} onOpenRoom={(selected) => {
    const url = new URL(window.location.href);
    url.searchParams.delete('invite');
    window.history.replaceState(null, '', url);
    setRoom(selected);
  }} /></>;
}

export default function App({ auth, apiUrl }) {
  const [session, setSession] = useState({ ready: false, user: null });
  const [error, setError] = useState('');
  const [themeState, setThemeState] = useState(loadTheme);
  useEffect(() => {
    document.documentElement.dataset.theme = themeState.theme;
  }, [themeState.theme]);
  useEffect(() => onAuthStateChanged(auth, (user) => setSession({ ready: true, user }), (failure) => {
    setError(authErrorMessage(failure));
    setSession({ ready: true, user: null });
  }), [auth]);
  const api = useMemo(() => session.user ? createApiClient(apiUrl, session.user) : null, [apiUrl, session.user]);

  async function logout() {
    try {
      await signOut(auth);
      setError('');
    } catch (failure) {
      setError(authErrorMessage(failure));
    }
  }

  return (
    <>
      <header className="site-header">
        <span className="brand">HashTogether<span className="brand-dot">.</span></span>
        <div className="header-controls">
          <button className="theme-toggle" aria-label={`Switch to ${themeState.theme === 'light' ? 'dark' : 'light'} theme`} aria-pressed={themeState.theme === 'dark'} onClick={() => setThemeState(saveTheme(themeState.theme === 'light' ? 'dark' : 'light'))}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              {themeState.theme === 'light' ? <path d="M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z" /> : <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>}
            </svg>
            {themeState.theme === 'light' ? 'Dark mode' : 'Light mode'}
          </button>
          {session.user && <div className="account"><span>{session.user.email}</span><button onClick={logout}>Sign out</button></div>}
        </div>
      </header>
      {error && <p className="error global-error" role="alert">{error}</p>}
      {themeState.error && <p className="error global-error" role="alert">{themeState.error}</p>}
      {!session.ready ? <main><p role="status">Checking your session...</p></main> :
        session.user ? <AiProvider key={session.user.uid} api={api}><LearnerHub api={api} theme={themeState.theme} uid={session.user.uid} /></AiProvider> : <AuthScreen auth={auth} />}
      <footer>HashTogether / CS6460 learning prototype / Python, hash maps, and thoughtful practice</footer>
    </>
  );
}
