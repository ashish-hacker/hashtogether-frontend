export default function Results({ attempt }) {
  if (!attempt) return <p className="muted">Run samples to see feedback here. Submit checks samples and hidden edge cases.</p>;
  const pending = ['queued', 'running'].includes(attempt.status);
  const passed = attempt.results.filter((result) => result.passed).length;
  return (
    <div aria-live="polite" aria-atomic="false">
      <p className={`result-summary ${attempt.status === 'passed' ? 'success' : ''}`}>
        {pending ? `${attempt.status === 'queued' ? 'Queued' : 'Running'} on JDoodle...` :
          attempt.status === 'error' ? 'Execution could not be completed' :
            `${passed} / ${attempt.results.length} tests passed`}
        <span className="badge">{attempt.mode === 'samples' ? 'Sample run' : 'Submission'}</span>
      </p>
      {attempt.error && <p role="alert" className="error">{attempt.error.message}</p>}
      {!pending && attempt.status === 'passed' && attempt.mode === 'samples' && <p>Samples passed. Submit to check hidden edge cases before considering the problem complete.</p>}
      {!pending && attempt.status === 'passed' && attempt.mode === 'submit' && <p>All tests passed. Think about why your approach works and which edge cases it handles.</p>}
      {attempt.results.map((result, index) => (
        <details key={`${result.name}-${index}`} className="test-result">
          <summary>
            <span className={result.passed ? 'success' : 'failure'}>{result.passed ? 'PASS' : 'FAIL'}</span>
            {' '}{result.name} - {result.status}
          </summary>
          {result.visible ? (
            <div className="test-details">
              <p>Input</p><pre>{result.stdin}</pre>
              <p>Expected output</p><pre>{result.expected}</pre>
              {result.diagnosticsAvailable ? <>
                <p>Your output</p><pre>{result.stdout || '(no output)'}</pre>
                {result.compileOutput && <><p>Compiler feedback</p><pre>{result.compileOutput}</pre></>}
                {result.stderr && <><p>Runtime feedback</p><pre>{result.stderr}</pre></>}
                {result.message && <pre>{result.message}</pre>}
              </> : <p className="muted">Run samples for output and error details. Full-suite diagnostics are withheld to protect hidden test data.</p>}
            </div>
          ) : <p className="muted">Hidden input and output are withheld. Use the sample tests to inspect error details.</p>}
          {result.time != null && <p className="muted">Execution time: {result.time}s{result.memory != null ? ` / Memory: ${result.memory} KB` : ''}</p>}
        </details>
      ))}
    </div>
  );
}
