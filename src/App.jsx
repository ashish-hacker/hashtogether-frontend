import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import AuthScreen from './AuthScreen.jsx';
import Workspace from './Workspace.jsx';
import { createApiClient } from './api.js';
import { authErrorMessage } from './auth-errors.js';

function Course({ api }) {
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

  if (problem) return <Workspace key={problem.id} problem={problem} api={api} onBack={() => setProblem(null)} />;
  return (
    <main className="course">
      <p className="eyebrow">Your learning sequence</p>
      <h1>Learn the hash-map pattern.</h1>
      <p className="lead">Start with a warm-up, then build toward transfer. Work at your own pace.</p>
      <p className="muted">Python is the prototype language. Hints, plan/reflection fields, and group rooms are scheduled for Weeks 3-4.</p>
      {error && <div className="error" role="alert">{error} <button onClick={() => { setError(''); setReload(reload + 1); }}>Retry loading</button></div>}
      {!course && !error && <p role="status">Loading problems...</p>}
      <div className="problem-list">
        {course?.problems.map((item) => (
          <article className={`card problem-card ${item.available ? '' : 'coming-soon'}`} key={item.id}>
            <span className="step-number">{item.order}</span>
            <div><h2>{item.title}</h2><p>{item.objective}</p></div>
            <button className={item.available ? 'primary' : ''} disabled={!item.available || loading} onClick={() => select(item.id)}>
              {item.available ? 'Open problem' : `Week ${item.order === 3 ? '3' : '4'}`}
            </button>
          </article>
        ))}
      </div>
      {loading && <p role="status">Opening problem...</p>}
    </main>
  );
}

export default function App({ auth, apiUrl }) {
  const [session, setSession] = useState({ ready: false, user: null });
  const [error, setError] = useState('');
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
        <span className="badge">Week 1-2 prototype</span>
        {session.user && <div className="account"><span>{session.user.email}</span><button onClick={logout}>Sign out</button></div>}
      </header>
      {error && <p className="error global-error" role="alert">{error}</p>}
      {!session.ready ? <main><p role="status">Checking your session...</p></main> :
        session.user ? <Course key={session.user.uid} api={api} /> : <AuthScreen auth={auth} />}
      <footer>HashTogether / CS6460 learning prototype / Python, hash maps, and thoughtful practice</footer>
    </>
  );
}
