import { useContext, useEffect, useRef, useState } from 'react';
import { AiContext } from './ai-context.js';

export default function AiFeedback({ api, problem, learning, source, studyCondition }) {
  const { connection } = useContext(AiContext);
  const [preview, setPreview] = useState(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [response, setResponse] = useState(null);
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), [connection?.version]);
  if (studyCondition || problem.assessment === 'transfer' || problem.id === 'inventory-reconciliation') return null;
  const input = {
    problem: { title: problem.title, statement: problem.statement },
    restatement: learning?.restatement ?? '', plan: learning?.plan ?? '', source,
  };
  const current = preview && preview.version === connection?.version && JSON.stringify(preview.input) === JSON.stringify(input);

  async function analyze() {
    if (busy || !current || !consent) return;
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    setError('');
    try {
      const result = await api.analyzeAi({
        provider: connection.provider, apiKey: connection.apiKey, model: connection.model,
        consent: true, problemId: problem.id, input: preview.input,
      }, request.signal);
      if (!request.signal.aborted) {
        setResponse({ ...result, version: connection.version });
        setConsent(false);
      }
    } catch (failure) { if (!request.signal.aborted) setError(failure.message); }
    finally {
      setBusy(false);
      if (controller.current === request) controller.current = null;
    }
  }

  return <section className="card">
    <h2>Optional AI coaching</h2>
    {!connection ? <p>Connect your own API key in AI connections to request advisory feedback on your saved plan and current code.</p> : <>
      <p>Provider: {connection.provider} / Model: {connection.model}. This request may incur API charges. AI can be wrong and does not run your tests or certify correctness.</p>
      <button disabled={busy || !learning?.plan || !learning?.restatement || source.length > 20000} onClick={() => {
        setPreview({ input, version: connection.version }); setConsent(false); setResponse(null); setError('');
      }}>Preview content for AI</button>
      {preview && <>
        <h3>Learning content to send</h3>
        <p>Only this problem statement, restatement, plan and code will be sent with instructional rules requesting observations, questions and a next step—not a replacement solution. Hidden tests, references, hints, room chats and account details are not included.</p>
        <div className="ai-preview">
          <h4>Problem: {preview.input.problem.title}</h4>
          <p>{preview.input.problem.statement}</p>
          <h4>Your understanding</h4>
          <p>{preview.input.restatement}</p>
          <h4>Your plan</h4>
          <p>{preview.input.plan}</p>
          <h4>Your code</h4>
          <pre><code>{preview.input.source}</code></pre>
        </div>
        {!current && <p role="status">Content or connection changed. Preview again before sending.</p>}
        <label className="checkbox-label"><input type="checkbox" checked={consent} disabled={!current || busy} onChange={(event) => setConsent(event.target.checked)} />I consent to sharing the previewed content with this provider under its API data policies and understand that this request may be billed.</label>
        <button className="primary" disabled={!current || !consent || busy} onClick={analyze}>{busy ? 'Requesting feedback...' : 'Request AI feedback'}</button>
      </>}
      {response?.version === connection.version && <div className="ai-feedback">
        <h3>Advisory feedback — not verified correctness</h3>
        <h4>Observations</h4><ul>{response.feedback.observations.map((text, index) => <li key={index}>{text}</li>)}</ul>
        <h4>Questions to consider</h4><ul>{response.feedback.questions.map((text, index) => <li key={index}>{text}</li>)}</ul>
        <h4>Next step</h4><p>{response.feedback.nextStep}</p>
      </div>}
    </>}
    {error && <p className="error" role="alert">{error}</p>}
  </section>;
}
