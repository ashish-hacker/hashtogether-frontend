import { useState } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';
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

  async function singleSignOn(providerId) {
    setBusy(true);
    setError('');
    try {
      const provider = providerId === 'google.com' ? new GoogleAuthProvider() : new OAuthProvider(providerId);
      if (providerId === 'apple.com') {
        provider.addScope('email');
        provider.addScope('name');
      }
      if (providerId === 'microsoft.com') provider.setCustomParameters({ tenant: 'common', prompt: 'select_account' });
      await signInWithPopup(auth, provider);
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
          <li>Plan first, write Python, and request hints when needed.</li>
          <li>Submit against edge cases, then reflect on your approach.</li>
        </ol>
        <p className="muted">Four authored problems, opt-in hints, and three-person rooms with approach chat. The final problem is a hint-free transfer task.</p>
      </section>
      <section className="card auth-card">
        <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
        <p className="muted">You should already be familiar with basic Python. This course practices problem solving, not language syntax.</p>
        <div className="sso-options" aria-label="Single sign-on">
          {[['google.com', 'Google'], ['apple.com', 'Apple'], ['microsoft.com', 'Microsoft']].map(([id, label]) =>
            <button key={id} disabled={busy} onClick={() => singleSignOn(id)}>Continue with {label}</button>)}
        </div>
        <p className="muted">Or use email and password. SSO providers must be enabled by the project owner. Signing in does not authorize AI access.</p>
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
