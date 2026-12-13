import { useEffect, useMemo, useState } from 'react';
import Workspace from './Workspace.jsx';

const workloadItems = [
  ['mental', 'Mental demand: very low (0) to very high (100)'],
  ['physical', 'Physical demand: very low (0) to very high (100)'],
  ['temporal', 'Time pressure: very low (0) to very high (100)'],
  ['performance', 'Perceived performance: perfect (0) to failure (100)'],
  ['effort', 'Effort: very low (0) to very high (100)'],
  ['frustration', 'Frustration: very low (0) to very high (100)'],
];
const usabilityItems = [
  'I would choose this workspace for another practice session.',
  'The workflow had unnecessary complexity.',
  'It was straightforward to find the next action.',
  'I needed someone else to explain how to use the interface.',
  'The parts of the workspace worked together coherently.',
  'The interface behaved inconsistently.',
  'I could learn the interface quickly.',
  'Navigating the workspace was cumbersome.',
  'I felt confident using the controls.',
  'I had to learn too much about the interface before starting.',
];
const presenceItems = [
  'I felt comfortable explaining my approach to peers.',
  'Peer discussion helped me question or refine my reasoning.',
  'The activity helped me connect examples to a problem-solving pattern.',
];

function download(data, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function Scale({ label, value, onChange }) {
  return <label>{label}<select required value={value ?? ''} onChange={(event) => onChange(Number(event.target.value))}>
    <option value="">Select a response</option>
    {[1, 2, 3, 4, 5].map((score) => <option key={score} value={score}>{score} - {['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'][score - 1]}</option>)}
  </select></label>;
}

function ResearchPanel({ api, rubric, busy, run }) {
  const [evidence, setEvidence] = useState(null);
  const [selection, setSelection] = useState('');
  const [scores, setScores] = useState({});
  const [comment, setComment] = useState('');
  const [saved, setSaved] = useState(false);
  const choices = evidence?.sessions.flatMap((session) => session.attempts
    .filter((attempt) => attempt.mode === 'submit' && ['passed', 'failed'].includes(attempt.status))
    .flatMap((attempt) => ['plan', 'reflection'].map((target) => ({
      key: `${session.participant.id}/${attempt.id}/${target}`, session, attempt, target,
    })))) ?? [];
  const chosen = choices.find((item) => item.key === selection);
  const reflection = chosen?.session.learning.find((item) => item.reflection?.attemptId === chosen.attempt.id)?.reflection;
  return <section className="card">
    <h2>Researcher tools</h2>
    <p>Only server-allowlisted accounts can access these tools. Pilot records are labeled; withdrawn sessions are excluded. Exports omit account UIDs and solution code, but free text may still contain identifying information.</p>
    <button disabled={busy} onClick={() => run(async () => { setEvidence(await api.exportStudy(true)); })}>Load consented study evidence</button>
    {evidence && <button disabled={busy} onClick={() => run(async () => download(await api.exportStudy(true), 'hashtogether-study-evidence.json'))}>Download private research JSON</button>}
    {evidence && <form onSubmit={(event) => {
      event.preventDefault();
      run(async () => {
        await api.rateStudy({ sessionId: chosen.session.participant.id, attemptId: chosen.attempt.id, target: chosen.target, scores, comment });
        setSaved(true);
      });
    }}>
      <label>Evidence to rate<select required value={selection} disabled={busy} onChange={(event) => { setSelection(event.target.value); setScores({}); setSaved(false); }}>
        <option value="">Select a submission and target</option>
        {choices.map((item) => <option key={item.key} value={item.key}>{item.session.participant.id.slice(0, 8)} / {item.attempt.problemId} / {item.attempt.id} / {item.target}</option>)}
      </select></label>
      {chosen && <pre>{JSON.stringify(chosen.target === 'plan' ? {
        restatement: chosen.attempt.restatement, plan: chosen.attempt.plan, review: chosen.attempt.planReview,
      } : reflection ?? 'No saved reflection for this attempt', null, 2)}</pre>}
      {rubric.map((criterion) => <label key={criterion.key}>{criterion.title}
        <select required disabled={busy} value={scores[criterion.key] ?? ''} onChange={(event) => { setScores({ ...scores, [criterion.key]: Number(event.target.value) }); setSaved(false); }}>
          <option value="">Select a score</option>
          {criterion.anchors.map((anchor, index) => <option key={index} value={index}>{index}: {anchor}</option>)}
        </select>
      </label>)}
      <label>Scoring explanation<textarea maxLength={4000} value={comment} onChange={(event) => setComment(event.target.value)} /></label>
      <button disabled={busy || !chosen || (chosen.target === 'plan' ? !chosen.attempt.plan : !reflection)}>Save rubric rating</button>
      {saved && <p role="status">Rubric rating saved with the evidence used.</p>}
    </form>}
  </section>;
}

export default function Study({ api, theme, onBack }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [consent, setConsent] = useState(false);
  const [rejoining, setRejoining] = useState(false);
  const [pilot, setPilot] = useState(true);
  const [background, setBackground] = useState({ priorPractice: '', priorExposure: false });
  const [attempt, setAttempt] = useState(null);
  const [workload, setWorkload] = useState({});
  const [externalHelp, setExternalHelp] = useState(false);
  const [notes, setNotes] = useState('');
  const [exit, setExit] = useState({ usability: Array(10).fill(null), groupExperience: false, presence: null, feedback: '' });
  const session = data?.session;
  const sessionId = session?.id;
  const scopedApi = useMemo(() => sessionId ? api.forStudy(sessionId) : null, [api, sessionId]);
  useEffect(() => {
    const controller = new AbortController();
    api.getStudy(controller.signal).then((result) => {
      if (!controller.signal.aborted) { setData(result); setAttempt(result.session?.currentAttempt ?? null); }
    }).catch((failure) => { if (!controller.signal.aborted) setError(failure.message); });
    return () => controller.abort();
  }, [api, reload]);
  async function run(operation) {
    setBusy(true);
    setError('');
    try { await operation(); } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  function updateSession(updated) {
    setData({ ...data, session: updated });
    setAttempt(null);
    setWorkload({});
    setNotes('');
    setExternalHelp(false);
    setRejoining(false);
    setConsent(false);
    setExit({ usability: Array(10).fill(null), groupExperience: false, presence: null, feedback: '' });
  }
  const readyAttempt = attempt?.mode === 'submit' && ['passed', 'failed'].includes(attempt.status);
  return <div className="study-page">
    <main>
      <button className="text-button" disabled={busy} onClick={onBack}>Back to practice hub</button>
      <h1>HashTogether study &amp; pilot</h1>
      <p>Participation is optional. Ordinary practice remains available without study consent.</p>
      <p className="muted">You should already be able to write basic Python loops and functions. Each task shows the next steps as you reach them; passing every test is not required to continue.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!data && !error && <p role="status">Loading the study... The backend may take up to a minute to start.</p>}
      {!data && error && <button disabled={busy} onClick={() => { setError(''); setReload((value) => value + 1); }}>Retry study loading</button>}
      {data && (!session || rejoining) && <section className="card">
        <h2>Study information and consent</h2>
        {rejoining && <p>Your previous session remains withdrawn and excluded from research exports. Fresh consent starts a separate session at the baseline. Repeat participation and prior exposure will be recorded; old answers are not reused.</p>}
        <p>Allow approximately 60 minutes for a baseline task, two frequency-counting practice variants, a hint-free transfer task and surveys. The two practice conditions and variant order are assigned randomly. A pilot may take longer; you may stop at any time.</p>
        <p>We store your background responses, task assignment, written plans and reviews when enabled, code submissions and test results, hint requests, reflections and survey responses in the project Firebase database. Ordinary room chats are not included in the research export. No AI service receives these records.</p>
        <p>The project researcher can access consented study evidence. Export files omit account identifiers and solution code, but are pseudonymous, not guaranteed anonymous: please do not enter names or personal information in free text. Results are exploratory, not grades.</p>
        <p>Withdrawing stops the study and excludes your session from future researcher exports; it does not erase existing database records or recall previously downloaded files. Contact the researcher for deletion requests.</p>
        <form onSubmit={(event) => {
          event.preventDefault();
          run(async () => updateSession(await api.enrollStudy({ consent: true, protocolVersion: data.protocolVersion, pilot, background,
            ...(rejoining ? { restartWithdrawnSessionId: session.id } : {}) })));
        }}>
          <label className="checkbox-label"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required />I understand the study information and voluntarily consent.</label>
          <label className="checkbox-label"><input type="checkbox" checked={pilot} onChange={(event) => setPilot(event.target.checked)} />This is a pilot/test session, not a main-study participant.</label>
          <Scale label="I am confident with basic Python." value={background.pythonConfidence} onChange={(value) => setBackground({ ...background, pythonConfidence: value })} />
          <Scale label="I am confident using hash maps and sets." value={background.hashMapConfidence} onChange={(value) => setBackground({ ...background, hashMapConfidence: value })} />
          <label>Previous programming practice<select required value={background.priorPractice} onChange={(event) => setBackground({ ...background, priorPractice: event.target.value })}>
            <option value="">Select</option><option value="none">None</option><option value="some">Some</option><option value="frequent">Frequent</option>
          </select></label>
          <label className="checkbox-label"><input type="checkbox" checked={background.priorExposure} onChange={(event) => setBackground({ ...background, priorExposure: event.target.checked })} />I have already seen or solved these HashTogether problems.</label>
          <button className="primary" disabled={busy || !consent}>{rejoining ? 'Consent and start a new session' : 'Consent and start'}</button>
          {rejoining && <button type="button" disabled={busy} onClick={() => { setRejoining(false); setConsent(false); }}>Cancel re-registration</button>}
        </form>
      </section>}
      {session && <section className="card">
        <p>Session: {session.id} / {session.pilot ? 'Pilot' : 'Main study'} / {session.status}</p>
        <button disabled={busy} onClick={() => run(async () => download(await api.exportStudy(), 'hashtogether-my-study.json'))}>Download my study evidence</button>
        {session.status === 'withdrawn' && !rejoining && <button className="primary" disabled={busy} onClick={() => {
          setConsent(false);
          setPilot(true);
          setBackground({ priorPractice: '', priorExposure: true });
          setRejoining(true);
        }}>Register again</button>}
        {session.status !== 'withdrawn' && <button disabled={busy} onClick={() => {
          if (window.confirm('Withdraw from the study? Your data will be excluded from future research exports; previously exported files cannot be recalled.')) run(async () => updateSession(await api.withdrawStudy()));
        }}>Withdraw participation</button>}
        {session.status === 'active' && session.stage < 4 && <h2>{session.stages[session.stage].name} / {session.stages[session.stage].condition}</h2>}
        {session.status === 'completed' && <p role="status">Study completed. Thank you. This is not a learning-gain score.</p>}
      </section>}
      {data?.researcher && <ResearchPanel api={api} rubric={data.rubric} busy={busy} run={run} />}
    </main>
    {session?.status === 'active' && session.problem && <>
      <Workspace key={`${session.id}-${session.stage}`} api={scopedApi} problem={session.problem} theme={theme} studyCondition={session.stages[session.stage].condition}
        initialAttempt={session.currentAttempt ?? null} onAttempt={setAttempt} onBack={onBack} />
      {!readyAttempt && <main><p role="status">After a full submission finishes (passed or failed), the task workload survey will appear here. Run samples alone does not unlock it.</p></main>}
      {readyAttempt &&
      <main><section className="card">
        <h2>Task workload survey</h2>
        <p>Complete a full submission first (passed or failed). For scaffolded and transfer tasks, save the reflection for that submission. Workload uses six NASA-TLX dimensions with an unweighted mean, not the weighted NASA-TLX procedure.</p>
        <form onSubmit={(event) => {
          event.preventDefault();
          run(async () => updateSession(await api.advanceStudy({ stage: session.stage, attemptId: attempt.id, workload, externalHelp, notes })));
        }}>
          {workloadItems.map(([key, label]) => <label key={key}>{label}<input required type="number" min="0" max="100" step="1" value={workload[key] ?? ''} onChange={(event) => setWorkload({ ...workload, [key]: event.target.value === '' ? '' : Number(event.target.value) })} /></label>)}
          <label className="checkbox-label"><input type="checkbox" checked={externalHelp} onChange={(event) => setExternalHelp(event.target.checked)} />I used external help or another practice workspace during this task.</label>
          <label>Anything that affected this task? Do not include personal information.<textarea maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
          <button className="primary" disabled={busy || !readyAttempt}>Save task survey and continue</button>
        </form>
      </section></main>
      }
    </>}
    {session?.status === 'active' && session.stage === 4 && <main><section className="card">
      <h2>Exit survey</h2>
      <p>This pilot uses project-authored usability and presence questions. The usability index is SUS-style but is not a validated SUS score; the presence questions are not the validated Community of Inquiry instrument.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        run(async () => updateSession(await api.finishStudy(exit)));
      }}>
        {usabilityItems.map((label, index) => <Scale key={label} label={label} value={exit.usability[index]} onChange={(value) => setExit({ ...exit, usability: exit.usability.map((score, position) => position === index ? value : score) })} />)}
        <label className="checkbox-label"><input type="checkbox" checked={exit.groupExperience} onChange={(event) => setExit({ ...exit, groupExperience: event.target.checked, presence: event.target.checked ? Array(3).fill(null) : null })} />I used a group room during this evaluation.</label>
        {exit.groupExperience && presenceItems.map((label, index) => <Scale key={label} label={label} value={exit.presence[index]} onChange={(value) => setExit({ ...exit, presence: exit.presence.map((score, position) => position === index ? value : score) })} />)}
        <label>What helped, what was confusing, and what would you change?<textarea maxLength={4000} value={exit.feedback} onChange={(event) => setExit({ ...exit, feedback: event.target.value })} /></label>
        <button className="primary" disabled={busy}>Finish study</button>
      </form>
    </section></main>}
  </div>;
}
