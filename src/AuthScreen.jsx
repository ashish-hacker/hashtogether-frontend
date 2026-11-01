import { useState } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { authErrorMessage } from './auth-errors.js';

export default function AuthScreen({ auth }) {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const authenticate = register ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      await authenticate(auth, email.trim(), password);
      setPassword('');
    } catch (failure) {
      setError(authErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="intro">
        <p className="eyebrow">Python / Hash maps / Self-paced</p>
        <h1>Build an approach.<br />Then make it work.</h1>
        <p>Practice problem solving with a focused workspace, clear examples, and feedback from real tests.</p>
        <ol className="journey">
          <li>Understand the problem and its examples.</li>
          <li>Write Python and try the sample tests.</li>
          <li>Submit against edge cases and learn from the results.</li>
        </ol>
        <p className="muted">Week 1-2 prototype: solo practice with two problems. Guided hints and group learning arrive in later milestones.</p>
      </section>
      <section className="card auth-card">
        <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
        <p className="muted">You should already be familiar with basic Python. This course practices problem solving, not language syntax.</p>
        <form onSubmit={submit}>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={busy} />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} required disabled={busy} />
          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Please wait...' : register ? 'Create account' : 'Sign in'}</button>
        </form>
        <button className="text-button" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>
          {register ? 'Already have an account? Sign in' : 'New here? Create an account'}
        </button>
      </section>
    </main>
  );
}
