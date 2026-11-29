import { useEffect, useRef, useState } from 'react';
import { AiContext } from './ai-context.js';

const keyGuides = {
  gemini: {
    label: 'Google AI Studio', url: 'https://aistudio.google.com/apikey',
    steps: ['Sign in to Google AI Studio and accept its terms if prompted.', 'Open API keys and create a key in a new or existing Google Cloud project. Use the current Gemini authorization key or an appropriately restricted standard key.', 'Copy the key and paste it into the field below. Review the project quota, data terms and any billing before selecting a model.'],
    note: 'Eligible models/accounts may have a free tier, with limits and availability restrictions. A Gemini app subscription is not API quota.',
  },
  openai: {
    label: 'OpenAI API keys', url: 'https://platform.openai.com/api-keys',
    steps: ['Sign in to the OpenAI API platform, not just the ChatGPT app.', 'Select your API project and create a new secret key. Grant only the required model-listing and Responses API permissions; copy the secret when it is shown.', 'Paste the key below. Check API billing/credits and project usage limits before requesting feedback.'],
    note: "ChatGPT Plus/Pro does not automatically pay for ordinary API-key usage. If the secret is lost, create a new key instead of sharing someone else's key.",
  },
  groq: {
    label: 'Groq Console API keys', url: 'https://console.groq.com/keys',
    steps: ['Create or sign in to your Groq Console account.', 'Open API Keys, choose Create API Key, give it a name such as HashTogether, and copy the secret.', 'Paste the key below. Check your account plan and the Limits page, then select a supported model returned by the connection check.'],
    note: 'Groq offers a rate-limited free plan; free availability and quotas depend on the model/account. A key is not unlimited free access. Do not enable a paid upgrade unless you intend to pay.',
  },
};

export default function AiProvider({ api, children }) {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState('gemini');
  const [apiKey, setApiKey] = useState('');
  const [consent, setConsent] = useState(false);
  const [connection, setConnection] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const version = useRef(0);
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  const guide = keyGuides[connection?.provider ?? provider];

  async function connect(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const request = new AbortController();
    controller.current = request;
    try {
      const result = await api.connectAi({ provider, apiKey: apiKey.trim(), consent: true }, request.signal);
      if (request.signal.aborted) return;
      setConnection({ provider, apiKey: apiKey.trim(), models: result.models, model: result.models[0], version: ++version.current });
      setApiKey('');
      setConsent(false);
    } catch (failure) { if (!request.signal.aborted) setError(failure.message); }
    finally {
      if (!request.signal.aborted) setBusy(false);
      if (controller.current === request) controller.current = null;
    }
  }

  return <AiContext.Provider value={{ connection }}>
    <main className="study-entry">
      <button aria-expanded={open} onClick={() => setOpen(!open)}>AI connections{connection ? ` / ${connection.provider}` : ''}</button>
      {open && <section className="card">
        <h2>Bring your own AI API key</h2>
        <p>This optional connection is separate from app login. Use an OpenAI, Google AI Studio Gemini, or Groq API key, not a password or browser token. API usage uses your API quota/billing, not automatically your consumer subscription.</p>
        <p>The key stays in this page's memory until disconnect, reload or sign-out. It is sent over the app's backend to the selected provider, never saved in our database or local/session storage. Browser extensions or compromised scripts could still access page memory; use a restricted, budget-limited key and revoke it in the provider console if needed.</p>
        <details>
          <summary>How to get an API key</summary>
          <p><a href={guide.url} target="_blank" rel="noopener noreferrer">Open {guide.label}</a></p>
          <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          <p>{guide.note}</p>
          {(connection?.provider ?? provider) === 'groq' && <p><a href="https://console.groq.com/settings/limits" target="_blank" rel="noopener noreferrer">Check Groq account limits</a></p>}
          <p>Paste the key only into the masked field in this app. Never put it in source code, chat, screenshots or recordings. Revoke it in the provider console if exposed.</p>
        </details>
        {connection ? <>
          <p role="status">API key accepted for model listing. Model inference permissions and quota are checked when you request feedback.</p>
          <label>AI model<select value={connection.model} onChange={(event) => setConnection({ ...connection, model: event.target.value, version: ++version.current })}>
            {connection.models.map((model) => <option key={model} value={model}>{model}</option>)}
          </select></label>
          <button onClick={() => { setConnection(null); setApiKey(''); setConsent(false); setError(''); }}>Disconnect AI</button>
          <p>Disconnect clears the app's in-memory key; it does not revoke the key at the provider or undo an already billed request.</p>
        </> : <form onSubmit={connect}>
          <fieldset disabled={busy}>
            <label htmlFor="ai-provider">AI provider</label>
            <select id="ai-provider" value={provider} onChange={(event) => { setProvider(event.target.value); setApiKey(''); setConsent(false); }}>
              <option value="gemini">Gemini API</option><option value="openai">OpenAI API</option><option value="groq">Groq API (free tier available)</option>
            </select>
            <label htmlFor="ai-key">Your API key</label>
            <input id="ai-key" type="password" autoComplete="off" spellCheck={false} maxLength={512} required value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
            <label className="checkbox-label"><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} />I consent to sending this key to HashTogether's backend and the selected provider to list available text models. No learning content is sent during connection.</label>
            <button disabled={!consent || !apiKey.trim() || busy}>{busy ? 'Checking provider...' : 'Connect API key'}</button>
          </fieldset>
        </form>}
        {error && <p className="error" role="alert">{error}</p>}
        <p className="muted">Feedback is optional and advisory. AI is unavailable for transfer problems and all active study sessions. We log assistance metadata separately from authored hint tiers; no key, prompt, or AI response is stored in that log.</p>
      </section>}
    </main>
    {children}
  </AiContext.Provider>;
}
