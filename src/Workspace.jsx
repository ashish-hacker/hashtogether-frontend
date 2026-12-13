import { Component, lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { pollAttempt } from './runner.js';
import Results from './Results.jsx';
import LearningPanel from './LearningPanel.jsx';
import AiFeedback from './AiFeedback.jsx';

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

export default function Workspace({ problem, api, onBack, theme = 'light', roomName, studyCondition, onAttempt, initialAttempt = null }) {
  const [source, setSource] = useState(problem.starterCode);
  const [attempt, setAttempt] = useState(initialAttempt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editorReady, setEditorReady] = useState(false);
  const [learning, setLearning] = useState(null);
  const controller = useRef(null);
  const pending = attempt && ['queued', 'running'].includes(attempt.status);
  const tooLong = source.length > 20000;
  const supportEnabled = studyCondition !== 'plain';
  const planReady = !supportEnabled || (learning?.plan && learning?.restatement);
  const learningSaved = useCallback((record) => {
    setLearning(record);
    if (!record?.plan || !record?.restatement) setEditorReady(false);
  }, []);

  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (attempt) onAttempt?.(attempt); }, [attempt, onAttempt]);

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
        <span className="badge">{roomName ? `Group: ${roomName}` : 'Solo'} / Python 3</span>
      </div>
      <div className="workspace-grid">
        <section className="card problem-panel">
          <p className="eyebrow">Problem {problem.order} / {problem.difficulty}</p>
          <h1>{problem.title}</h1>
          <p className="objective">{problem.objective}</p>
          <details className="concept-guide">
            <summary>Python terms and prerequisites</summary>
            <p>This course assumes you can write Python variables, loops and functions. It is not a first programming course.</p>
            <dl>
              <dt>Index</dt><dd>A position in a list or string, counting from zero. In <code>[8, 4, 9]</code>, the value <code>4</code> is at index <code>1</code>.</dd>
              <dt>Input and output</dt><dd>Input is the data given to your function; output is the value it returns. Keep the starter&apos;s JSON reading and writing code unchanged.</dd>
            </dl>
          </details>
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
          {supportEnabled ? <LearningPanel problem={problem} api={api} attempt={attempt} onSaved={learningSaved} /> :
            <section className="card"><h2>{studyCondition === 'transfer' ? 'Hint-free transfer' : 'Plain-editor task'}</h2><p>No planning prompts, authored hints or reflection support in this condition. Work independently; external assistance is not monitored and must be reported in the task survey.</p></section>}
          {planReady && <>
          <AiFeedback api={api} problem={problem} learning={learning} source={source} studyCondition={studyCondition} />
          <section className="card editor-card">
            <div className="panel-heading">
              <h2>Implement</h2>
              <span className="muted">Python 3 / stdin &amp; stdout</span>
            </div>
            <p className="muted">Write your solution in <code>solve</code>. The starter handles JSON input and output. Code runs only on hosted JDoodle.</p>
            {roomName && <p className="muted">Your code, hints, plans and submissions remain private. Discuss approaches in chat; this room does not share an editor.</p>}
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
                    readOnly: busy || !!pending || !planReady,
                    ariaLabel: 'Python solution editor',
                  }}
                />
              </Suspense>
            </EditorBoundary>
            <div className="editor-actions">
              <button onClick={() => execute('samples')} disabled={!planReady || !editorReady || busy || pending || !source.trim() || tooLong}>Run samples</button>
              <button className="primary" onClick={() => execute('submit')} disabled={!planReady || !editorReady || busy || pending || !source.trim() || tooLong}>Submit</button>
              <button className="text-button" disabled={busy || pending} onClick={() => { if (window.confirm('Replace your code with the starter?')) setSource(problem.starterCode); }}>Reset code</button>
              <span className="muted">{problem.samples.length} samples / {problem.hiddenTestCount} hidden tests</span>
            </div>
            {tooLong && <p className="error" role="alert">Code must be at most 20,000 characters.</p>}
          </section>
          </>}
          {(planReady || attempt) && <section className="card results-panel">
            <h2>Test feedback</h2>
            {error && <p className="error" role="alert">{error}</p>}
            {pending && !busy && <button onClick={() => execute(attempt.mode, true)}>Check status</button>}
            <Results attempt={attempt} />
          </section>}
        </div>
      </div>
    </main>
  );
}
