import React from 'react';
import ReactDOM from 'react-dom/client';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import App from './App.jsx';
import { readFrontendConfig } from './config.js';
import './styles.css';

const config = readFrontendConfig(import.meta.env);
let screen;
if (config.error) {
  screen = <main className="card config-error"><h1>HashTogether needs configuration</h1><p role="alert" className="error">{config.error}</p><p>Copy <code>.env.example</code> to <code>.env</code>, enter the Firebase web configuration and backend URL, then restart Vite. For Vercel, set the variables in Project Settings and redeploy.</p></main>;
} else {
  try {
    const auth = getAuth(initializeApp(config.firebase));
    screen = <App auth={auth} apiUrl={config.apiUrl} />;
  } catch {
    screen = <main className="card config-error"><h1>Firebase initialization failed</h1><p role="alert" className="error">Check the Firebase web configuration and reload. Never use Firebase Admin credentials in the frontend.</p></main>;
  }
}
ReactDOM.createRoot(document.getElementById('root')).render(<React.StrictMode>{screen}</React.StrictMode>);
