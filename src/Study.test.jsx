import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import Study from './Study.jsx';

vi.mock('./Workspace.jsx', () => ({
  default: ({ studyCondition, onAttempt }) => <section>
    <p>Condition: {studyCondition}</p>
    <button onClick={() => onAttempt({ id: 'finished', mode: 'submit', status: 'failed' })}>Simulate finished submission</button>
  </section>,
}));
const stages = [
  { name: 'Baseline', condition: 'plain' },
  { name: 'Practice 1', condition: 'scaffolded' },
  { name: 'Practice 2', condition: 'plain' },
  { name: 'Transfer', condition: 'transfer' },
];
const session = { id: 'study-id', stage: 0, stages, status: 'active', pilot: true, problem: {} };
function fixture(current = null) {
  return {
    getStudy: vi.fn().mockResolvedValue({ protocolVersion: 'hashtogether-pilot-v1', researcher: false, rubric: [], session: current }),
    forStudy: vi.fn().mockReturnValue({}),
    enrollStudy: vi.fn().mockResolvedValue(session),
    advanceStudy: vi.fn().mockResolvedValue({ ...session, stage: 1 }),
    finishStudy: vi.fn().mockResolvedValue({ ...session, stage: 4, status: 'completed', problem: null }),
    withdrawStudy: vi.fn().mockResolvedValue({ ...session, status: 'withdrawn', problem: null }),
  };
}

it('requires explicit consent and background answers, labels pilots and enters the assigned condition', async () => {
  const user = userEvent.setup();
  const api = fixture();
  render(<Study api={api} onBack={vi.fn()} />);
  await screen.findByRole('heading', { name: 'Study information and consent' });
  expect(screen.getByRole('button', { name: 'Consent and start' })).toBeDisabled();
  expect(screen.queryByRole('heading', { name: 'Researcher tools' })).not.toBeInTheDocument();
  await user.click(screen.getByLabelText(/voluntarily consent/));
  await user.selectOptions(screen.getByLabelText('I am confident with basic Python.'), '3');
  await user.selectOptions(screen.getByLabelText('I am confident using hash maps and sets.'), '2');
  await user.selectOptions(screen.getByLabelText('Previous programming practice'), 'some');
  await user.click(screen.getByRole('button', { name: 'Consent and start' }));
  await screen.findByText('Condition: plain');
  expect(api.enrollStudy).toHaveBeenCalledWith({
    consent: true, protocolVersion: 'hashtogether-pilot-v1', pilot: true,
    background: { pythonConfidence: 3, hashMapConfidence: 2, priorPractice: 'some', priorExposure: false },
  });
});

it('accepts a failed full submission, records workload and external help, and switches to the next assigned condition', async () => {
  const user = userEvent.setup();
  const api = fixture(session);
  render(<Study api={api} onBack={vi.fn()} />);
  await screen.findByText('Condition: plain');
  expect(screen.queryByRole('button', { name: 'Save task survey and continue' })).not.toBeInTheDocument();
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Simulate finished submission' }));
  for (const input of screen.getAllByRole('spinbutton')) await user.type(input, '20');
  await user.click(screen.getByLabelText(/I used external help/));
  await user.click(screen.getByRole('button', { name: 'Save task survey and continue' }));
  await screen.findByText('Condition: scaffolded');
  expect(api.advanceStudy).toHaveBeenCalledWith({
    stage: 0, attemptId: 'finished', workload: { mental: 20, physical: 20, temporal: 20, performance: 20, effort: 20, frustration: 20 }, externalHelp: true, notes: '',
  });
  expect(screen.queryByRole('button', { name: 'Save task survey and continue' })).not.toBeInTheDocument();
});

it('explains cold-start loading and lets the learner retry a failed study load', async () => {
  const user = userEvent.setup();
  const api = fixture();
  api.getStudy.mockRejectedValueOnce(new Error('The backend is temporarily unavailable.'));
  render(<Study api={api} onBack={vi.fn()} />);
  expect(screen.getByRole('status')).toHaveTextContent('up to a minute');
  expect(screen.queryByRole('button', { name: 'Retry study loading' })).not.toBeInTheDocument();
  expect(await screen.findByRole('alert')).toHaveTextContent('temporarily unavailable');
  await user.click(screen.getByRole('button', { name: 'Retry study loading' }));
  await screen.findByRole('heading', { name: 'Study information and consent' });
  expect(api.getStudy).toHaveBeenCalledTimes(2);
});

it.each([
  { mode: 'samples', status: 'passed' },
  { mode: 'submit', status: 'error' },
  { mode: 'submit', status: 'running' },
])('keeps task workload questions hidden for $mode / $status attempts', async (currentAttempt) => {
  render(<Study api={fixture({ ...session, currentAttempt: { id: 'existing', ...currentAttempt } })} onBack={vi.fn()} />);
  await screen.findByText('Condition: plain');
  expect(screen.queryByRole('heading', { name: 'Task workload survey' })).not.toBeInTheDocument();
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
});

it('skips group presence questions for solo participants and identifies unvalidated pilot survey scores', async () => {
  const user = userEvent.setup();
  const api = fixture({ ...session, stage: 4, problem: null });
  render(<Study api={api} onBack={vi.fn()} />);
  await screen.findByRole('heading', { name: 'Exit survey' });
  expect(screen.getByText(/not a validated SUS score/)).toBeInTheDocument();
  expect(screen.queryByLabelText('I felt comfortable explaining my approach to peers.')).not.toBeInTheDocument();
  for (const select of screen.getAllByRole('combobox')) await user.selectOptions(select, '3');
  await user.click(screen.getByRole('button', { name: 'Finish study' }));
  await screen.findByText(/Study completed/);
  expect(api.finishStudy.mock.lastCall[0]).toEqual({ usability: Array(10).fill(3), groupExperience: false, presence: null, feedback: '' });
});

it('withdraws only after confirmation and makes the active task unavailable', async () => {
  const user = userEvent.setup();
  const api = fixture(session);
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<Study api={api} onBack={vi.fn()} />);
  await screen.findByText('Condition: plain');
  await user.click(screen.getByRole('button', { name: 'Withdraw participation' }));
  expect(api.withdrawStudy).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Withdraw participation' }));
  await waitFor(() => expect(screen.queryByText('Condition: plain')).not.toBeInTheDocument());
  expect(api.withdrawStudy).toHaveBeenCalledTimes(1);
});

it('offers fresh consent after withdrawal and starts a new session without reusing old answers', async () => {
  const user = userEvent.setup();
  const api = fixture({ ...session, status: 'withdrawn', problem: null });
  api.enrollStudy.mockResolvedValue({ ...session, id: 'new-session-id', repeatParticipation: true });
  render(<Study api={api} onBack={vi.fn()} />);
  await user.click(await screen.findByRole('button', { name: 'Register again' }));
  expect(screen.getByText(/previous session remains withdrawn/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Consent and start a new session' })).toBeDisabled();
  expect(screen.getByLabelText(/already seen or solved/)).toBeChecked();
  await user.selectOptions(screen.getByLabelText('I am confident with basic Python.'), '3');
  await user.selectOptions(screen.getByLabelText('I am confident using hash maps and sets.'), '2');
  await user.selectOptions(screen.getByLabelText('Previous programming practice'), 'some');
  await user.click(screen.getByLabelText(/voluntarily consent/));
  await user.click(screen.getByRole('button', { name: 'Consent and start a new session' }));
  await screen.findByText('Condition: plain');
  expect(api.enrollStudy).toHaveBeenCalledWith({
    consent: true, protocolVersion: 'hashtogether-pilot-v1', pilot: true, restartWithdrawnSessionId: 'study-id',
    background: { pythonConfidence: 3, hashMapConfidence: 2, priorPractice: 'some', priorExposure: true },
  });
  expect(screen.queryByRole('button', { name: 'Register again' })).not.toBeInTheDocument();
});

it('lets server-approved researchers inspect evidence and explicitly assign rubric scores', async () => {
  const user = userEvent.setup();
  const rubric = [
    { key: 'pattern', title: 'Identify the pattern', anchors: ['Absent', 'Partial', 'Accurate'] },
    { key: 'justification', title: 'Justify the approach', anchors: ['Absent', 'Partial', 'Sound'] },
    { key: 'edgeCases', title: 'Consider edge cases', anchors: ['Absent', 'Partial', 'Explained'] },
  ];
  const api = fixture();
  api.getStudy.mockResolvedValue({ researcher: true, session: null, protocolVersion: 'v1', rubric });
  api.exportStudy = vi.fn().mockResolvedValue({ sessions: [{
    participant: { id: 'participant' }, attempts: [{ id: 'attempt', problemId: 'task', mode: 'submit', status: 'failed', restatement: 'Task', plan: 'Count values first.' }],
    learning: [],
  }] });
  api.rateStudy = vi.fn().mockResolvedValue({});
  render(<Study api={api} onBack={vi.fn()} />);
  await screen.findByRole('heading', { name: 'Researcher tools' });
  await user.click(screen.getByRole('button', { name: 'Load consented study evidence' }));
  await user.selectOptions(await screen.findByLabelText('Evidence to rate'), 'participant/attempt/plan');
  expect(screen.getByText(/Count values first/)).toBeInTheDocument();
  await user.selectOptions(screen.getByLabelText('Identify the pattern'), '2');
  await user.selectOptions(screen.getByLabelText('Justify the approach'), '1');
  await user.selectOptions(screen.getByLabelText('Consider edge cases'), '0');
  await user.click(screen.getByRole('button', { name: 'Save rubric rating' }));
  await screen.findByText(/Rubric rating saved/);
  expect(api.rateStudy).toHaveBeenCalledWith({ sessionId: 'participant', attemptId: 'attempt', target: 'plan', scores: { pattern: 2, justification: 1, edgeCases: 0 }, comment: '' });
});
