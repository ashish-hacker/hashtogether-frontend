import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { pollAttempt } from './runner.js';
import Results from './Results.jsx';

const CodeEditor = lazy(() => import('./CodeEditor.jsx'));

class EditorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return <p className="error" role="alert">The Python editor could not load. Check your connection and reload this page.</p>;
    return this.props.children;
  }
}

export default function Workspace({ problem, api, onBack, theme = 'light' }) {
  const [source, setSource] = useState(problem.starterCode);
  const [attempt, setAttempt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editorReady, setEditorReady] = useState(false);
  const controller = useRef(null);
  const pending = attempt && ['queued', 'running'].includes(attempt.status);
  const tooLong = source.length > 20000;

  useEffect(() => () => controller.current?.abort(), []);

  async function execute(mode, resume = false) {
    if (controller.current) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError('');
    try {
      const initial = resume ? attempt : await api.startAttempt({ problemId: problem.id, source, mode }, current.signal);
      await pollAttempt(api, initial, { signal: current.signal, onUpdate: setAttempt });
    } catch (failure) {
      if (!current.signal.aborted) setError(failure.message);
    } finally {
      if (!current.signal.aborted) setBusy(false);
      if (controller.current === current) controller.current = null;
    }
  }

  function back() {
    if (!window.confirm('Return to the problem list? Code in this workspace is not saved between visits.')) return;
    onBack();
  }

  return (
    <main>
      <div className="workspace-heading">
        <button className="text-button" onClick={back} disabled={busy || pending}>Back to problems</button>
        <span className="badge">Solo / Python 3</span>
      </div>
      <div className="workspace-grid">
        <section className="card problem-panel">
          <p className="eyebrow">Problem {problem.order} / {problem.difficulty}</p>
          <h1>{problem.title}</h1>
          <p className="objective">{problem.objective}</p>
          <h2>Understand</h2>
          <p>{problem.statement}</p>
          <h3>Input</h3><p>{problem.inputFormat}</p>
          <h3>Output</h3><p>{problem.outputFormat}</p>
          <h3>Constraints</h3>
          <ul>{problem.constraints.map((constraint) => <li key={constraint}>{constraint}</li>)}</ul>
          <h2>Examples</h2>
          {problem.samples.map((sample, index) => (
            <div className="sample" key={sample.name}>
              <h3>Example {index + 1}: {sample.name}</h3>
              <p>Input</p><pre>{sample.stdin}</pre>
              <p>Output</p><pre>{sample.expected}</pre>
              <p className="muted">{sample.explanation}</p>
            </div>
          ))}
        </section>
        <div className="coding-panel">
          <section className="card editor-card">
            <div className="panel-heading">
              <h2>Implement</h2>
              <span className="muted">Python 3 / stdin &amp; stdout</span>
            </div>
            <p className="muted">Write your solution in <code>solve</code>. The starter handles JSON input and output. Code runs only on hosted JDoodle.</p>
            <p className="muted">Each Run samples or Submit uses one execution credit. JDoodle Free allows 20 credits per day across this project.</p>
            <EditorBoundary>
              <Suspense fallback={<p role="status">Loading Python editor...</p>}>
                <CodeEditor
                  height="390px"
                  language="python"
                  theme={theme === 'dark' ? 'vs-dark' : 'vs'}
                  value={source}
                  onMount={() => setEditorReady(true)}
                  onChange={(value) => setSource(value ?? '')}
                  loading={<p role="status">Loading Python editor...</p>}
                  options={{
                    minimap: { enabled: false },
                    fontSize: 14,
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    tabSize: 4,
                    readOnly: busy || !!pending,
                    ariaLabel: 'Python solution editor',
                  }}
                />
              </Suspense>
            </EditorBoundary>
            <div className="editor-actions">
              <button onClick={() => execute('samples')} disabled={!editorReady || busy || pending || !source.trim() || tooLong}>Run samples</button>
              <button className="primary" onClick={() => execute('submit')} disabled={!editorReady || busy || pending || !source.trim() || tooLong}>Submit</button>
              <button className="text-button" disabled={busy || pending} onClick={() => { if (window.confirm('Replace your code with the starter?')) setSource(problem.starterCode); }}>Reset code</button>
              <span className="muted">{problem.samples.length} samples / {problem.hiddenTestCount} hidden tests</span>
            </div>
            {tooLong && <p className="error" role="alert">Code must be at most 20,000 characters.</p>}
          </section>
          <section className="card results-panel">
            <h2>Test feedback</h2>
            {error && <p className="error" role="alert">{error}</p>}
            {pending && !busy && <button onClick={() => execute(attempt.mode, true)}>Check status</button>}
            <Results attempt={attempt} />
          </section>
        </div>
      </div>
    </main>
  );
}
