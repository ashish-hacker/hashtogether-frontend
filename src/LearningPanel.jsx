import { useEffect, useState } from 'react';

const emptyReview = () => ({
  dryRuns: [{ input: '', expected: '', trace: '' }, { input: '', expected: '', trace: '' }],
  edgeCase: '', reasoning: '',
});

export default function LearningPanel({ problem, api, attempt, onSaved }) {
  const [record, setRecord] = useState(null);
  const [notes, setNotes] = useState({ restatement: '', plan: '' });
  const [review, setReview] = useState(emptyReview);
  const [reflection, setReflection] = useState({ pattern: '', reasoning: '', nextStep: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.getLearning(problem.id, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setRecord(data);
      setNotes({ restatement: data.restatement, plan: data.plan });
      setReview(data.review ?? emptyReview());
      if (data.reflection) setReflection(data.reflection);
      onSaved(data);
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [api, problem.id, reload, onSaved]);
  useEffect(() => {
    if (!['passed', 'failed', 'error'].includes(attempt?.status)) return;
    const controller = new AbortController();
    api.getLearning(problem.id, controller.signal).then((data) => {
      if (!controller.signal.aborted) setRecord(data);
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [api, problem.id, attempt?.id, attempt?.status]);

  async function save(operation) {
    setBusy(true);
    setError('');
    try {
      const updated = await operation();
      setRecord(updated);
      setNotes({ restatement: updated.restatement, plan: updated.plan });
      onSaved(updated);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  const submitted = attempt?.mode === 'submit' && ['passed', 'failed'].includes(attempt.status);
  const planSaved = Boolean(notes.plan && record?.plan === notes.plan && record?.restatement === notes.restatement);
  function editNote(key, value) {
    setNotes({ ...notes, [key]: value });
    setReview(emptyReview());
    onSaved(null);
  }
  function editDryRun(index, key, value) {
    setReview({ ...review, dryRuns: review.dryRuns.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row) });
  }
  return (
    <section className="card learning-panel" aria-label="Learning steps">
      <h2>Plan before code</h2>
      <p className="muted">Restate the task and describe an approach. Save both before using the editor or requesting a hint.</p>
      <p className="muted">Step 1: understand and plan. After saving, the editor, optional self-review and available support will appear. Reflection follows a full submission.</p>
      {problem.hintCount === 0 && <p className="muted">Hint-free transfer: apply the pattern in this new context without authored hints. External help is not monitored.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {!record && !error && <p role="status">Loading your learning notes... The backend may take up to a minute to start.</p>}
      {!record && error && <button onClick={() => { setError(''); setReload((value) => value + 1); }}>Retry learning notes</button>}
      <form onSubmit={(event) => { event.preventDefault(); save(() => api.savePlan(problem.id, notes)); }}>
        <fieldset disabled={!record || busy}>
          <label htmlFor="restatement">In your own words, what is the problem asking?</label>
          <textarea id="restatement" required maxLength={4000} value={notes.restatement} onChange={(event) => editNote('restatement', event.target.value)} />
          <label htmlFor="approach">Your approach or pseudocode (include an edge case)</label>
          <p className="muted" id="approach-help">Pseudocode means describing your steps in plain language; it does not need valid Python syntax. An edge case is an unusual or boundary input, such as an empty list when the task allows one.</p>
          <textarea id="approach" aria-describedby="approach-help" required maxLength={4000} value={notes.plan} onChange={(event) => editNote('plan', event.target.value)} />
          <button type="submit" disabled={!notes.restatement.trim() || !notes.plan.trim()}>Save plan</button>
        </fieldset>
      </form>
      {planSaved && <>
      <p role="status">Plan saved - not checked for correctness. Dry-run your approach before coding.</p>
      <details className="plan-review">
      <summary>Optional self-review: dry-run your plan</summary>
      <h2>Review your plan</h2>
      <p className="muted">A dry run means following your proposed steps by hand for one input. This is optional self-review, not automated approval; examples can reveal mistakes but do not prove correctness.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        save(async () => {
          const updated = await api.savePlan(problem.id, { ...notes, review });
          setReview(updated.review);
          return updated;
        });
      }}>
        <fieldset disabled={!planSaved || busy}>
          <div className="plan-dry-runs">
            <table>
              <caption>Dry runs: use a typical input and a contrasting or boundary input</caption>
              <thead><tr><th scope="col">Case</th><th scope="col">Input</th><th scope="col">Expected output</th><th scope="col">Trace and result</th></tr></thead>
              <tbody>{review.dryRuns.map((row, index) => <tr key={index}>
                <th scope="row">{index + 1}</th>
                {['input', 'expected', 'trace'].map((key) => <td key={key}>
                  <label className="sr-only" htmlFor={`dry-run-${index}-${key}`}>Dry run {index + 1} {key === 'expected' ? 'expected output' : key === 'trace' ? 'trace and result' : 'input'}</label>
                  <textarea id={`dry-run-${index}-${key}`} required maxLength={4000} value={row[key]} onChange={(event) => editDryRun(index, key, event.target.value)} />
                </td>)}
              </tr>)}</tbody>
            </table>
          </div>
          <label htmlFor="plan-edge-case">Which edge case could break your approach, and how does it handle it?</label>
          <textarea id="plan-edge-case" required maxLength={4000} value={review.edgeCase} onChange={(event) => setReview({ ...review, edgeCase: event.target.value })} />
          <label htmlFor="plan-reasoning">Why should it work for every valid input? State what stays true at each step.</label>
          <textarea id="plan-reasoning" required maxLength={4000} value={review.reasoning} onChange={(event) => setReview({ ...review, reasoning: event.target.value })} />
          <p className="muted">Also consider time and space costs. You can discuss the reasoning with a teammate or instructor; this app does not certify it.</p>
          <button type="submit" disabled={!review.edgeCase.trim() || !review.reasoning.trim() || review.dryRuns.some((row) => Object.values(row).some((value) => !value.trim()))}>Save self-review</button>
        </fieldset>
      </form>
      {planSaved && record.review && JSON.stringify(record.review) === JSON.stringify(review) && <p role="status">Self-review saved privately with this plan - correctness has not been verified.</p>}
      </details>
      {problem.hintCount > 0 && <>
      <h2>Choose your support</h2>
        <p className="muted">Hints are opt-in and logged, not a penalty. Try explaining what you are stuck on before requesting the next tier.</p>
        {record?.revealedHints.map((hint) => <div className="hint" key={hint.tier}><h3>Tier {hint.tier}</h3><p>{hint.text}</p></div>)}
        <button disabled={!record?.plan || busy || record.revealedHints.length >= problem.hintCount || record.plan !== notes.plan || record.restatement !== notes.restatement}
          onClick={() => save(() => api.revealHint(problem.id, record.revealedHints.length + 1))}>
          {record && record.revealedHints.length >= problem.hintCount ? 'All hint tiers revealed' : `Request hint tier ${(record?.revealedHints.length ?? 0) + 1}`}
        </button>
      </>}
      {record && <p className="muted">Saved evidence: {record.sampleRuns} sample runs / {record.submissions} full submissions / {record.hintLog.length} hint tiers.
        {record.firstPassedAt !== null && <> First full pass after {Math.max(0, Math.round((record.firstPassedAt - record.startedAt) / 1000))} seconds from your first saved plan.</>}</p>}
      {submitted && <>
        <h2>Reflect on your {attempt.status === 'passed' ? 'solution' : 'next step'}</h2>
        <form onSubmit={(event) => { event.preventDefault(); save(() => api.saveReflection(problem.id, { attemptId: attempt.id, ...Object.fromEntries(['pattern', 'reasoning', 'nextStep'].map((key) => [key, reflection[key]])) })); }}>
          <fieldset disabled={busy}>
            <label htmlFor="reflection-pattern">Which pattern did you use?</label>
            <textarea id="reflection-pattern" required maxLength={4000} value={reflection.pattern} onChange={(event) => setReflection({ ...reflection, pattern: event.target.value })} />
            <label htmlFor="reflection-reasoning">{attempt.status === 'passed' ? 'Why did your approach work?' : 'What might explain the failed tests?'}</label>
            <textarea id="reflection-reasoning" required maxLength={4000} value={reflection.reasoning} onChange={(event) => setReflection({ ...reflection, reasoning: event.target.value })} />
            <label htmlFor="reflection-next">What edge case or improvement would you try next?</label>
            <textarea id="reflection-next" required maxLength={4000} value={reflection.nextStep} onChange={(event) => setReflection({ ...reflection, nextStep: event.target.value })} />
            <button type="submit">Save reflection</button>
          </fieldset>
        </form>
        {record?.reflection?.attemptId === attempt.id && <p className="success" role="status">Reflection saved with this submission. Your learning cycle is recorded.</p>}
      </>}
      </>}
    </section>
  );
}
