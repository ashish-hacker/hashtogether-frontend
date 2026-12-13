import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { useEffect } from 'react';
import Workspace from './Workspace.jsx';

vi.mock('./CodeEditor.jsx', () => ({
  default: function MockCodeEditor({ value, onChange, onMount, options, theme }) {
    useEffect(() => { onMount(); }, [onMount]);
    return <textarea aria-label="Python solution editor" data-editor-theme={theme} value={value} readOnly={options.readOnly} onChange={(event) => onChange(event.target.value)} />;
  },
}));
vi.mock('./runner.js', async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, pollAttempt: (api, initial, options) => original.pollAttempt(api, initial, { ...options, sleep: async () => {} }) };
});

const problem = {
  id: 'duplicate-detection', order: 1, title: 'Duplicate Detection', difficulty: 'Warm-up',
  objective: 'Remember values.', statement: 'Find duplicates.', inputFormat: 'JSON array',
  outputFormat: 'JSON boolean', constraints: ['At most 10,000 values'],
  starterCode: 'print(false)', hiddenTestCount: 1, hintCount: 3,
  samples: [{ name: 'Duplicate', stdin: '[1,1]', expected: 'true', explanation: '1 repeats.' }],
};
const result = {
  id: 'saved', status: 'passed', mode: 'samples', error: null,
  results: [{ name: 'Duplicate', visible: true, diagnosticsAvailable: true, passed: true, status: 'Accepted', stdin: '[1,1]', expected: 'true', stdout: 'true' }],
};
const savedLearning = { restatement: 'Find repeated values.', plan: 'Remember earlier values in a set.',
  hintLog: [], revealedHints: [], sampleRuns: 0, submissions: 0, firstPassedAt: null, reflection: null };
function withLearning(api) { return { getLearning: vi.fn().mockResolvedValue(savedLearning), ...api }; }

it('runs edited Python against samples and displays actual returned feedback', async () => {
  const user = userEvent.setup();
  const api = withLearning({ startAttempt: vi.fn().mockResolvedValue({ ...result, status: 'queued', results: [] }), getAttempt: vi.fn().mockResolvedValue(result) });
  render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await user.clear(await screen.findByLabelText('Python solution editor'));
  await user.type(screen.getByLabelText('Python solution editor'), 'print(True)');
  await user.click(screen.getByRole('button', { name: 'Run samples' }));
  await screen.findByText('1 / 1 tests passed');
  expect(api.startAttempt.mock.calls[0][0]).toEqual({ problemId: problem.id, source: 'print(True)', mode: 'samples' });
  expect(screen.getByText(/Samples passed/)).toBeInTheDocument();
});

it('uses submit mode for hidden tests and surfaces provider failures without claiming success', async () => {
  const user = userEvent.setup();
  const api = withLearning({ startAttempt: vi.fn().mockRejectedValue(new Error('Provider quota exhausted')) });
  render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await screen.findByLabelText('Python solution editor');
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Provider quota exhausted');
  expect(api.startAttempt.mock.calls[0][0].mode).toBe('submit');
  expect(screen.queryByText(/tests passed/)).not.toBeInTheDocument();
});

it('resumes status checks after a polling error without resubmitting code', async () => {
  const user = userEvent.setup();
  const api = withLearning({
    startAttempt: vi.fn().mockResolvedValue({ ...result, status: 'queued', results: [] }),
    getAttempt: vi.fn().mockRejectedValueOnce(new Error('Temporary connection failure')).mockResolvedValue(result),
  });
  render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await screen.findByLabelText('Python solution editor');
  await user.click(screen.getByRole('button', { name: 'Run samples' }));
  await screen.findByRole('button', { name: 'Check status' });
  await user.click(screen.getByRole('button', { name: 'Check status' }));
  await screen.findByText('1 / 1 tests passed');
  expect(api.startAttempt).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Run samples' })).toBeEnabled());
});

it('updates the editor theme without losing the current solution', async () => {
  const user = userEvent.setup();
  const api = withLearning({});
  const onBack = vi.fn();
  const { rerender } = render(<Workspace problem={problem} api={api} onBack={onBack} theme="light" />);
  const editor = await screen.findByLabelText('Python solution editor');
  await user.clear(editor);
  await user.type(editor, 'print(True)');
  rerender(<Workspace problem={problem} api={api} onBack={onBack} theme="dark" />);
  expect(editor).toHaveAttribute('data-editor-theme', 'vs-dark');
  expect(editor).toHaveValue('print(True)');
});

it('requires a saved plan, reveals only requested hints, and saves reflection after a failed full submission', async () => {
  const user = userEvent.setup();
  const empty = { ...savedLearning, restatement: '', plan: '' };
  const hinted = { ...savedLearning, hintLog: [{ tier: 1, requestedAt: 100 }],
    revealedHints: [{ tier: 1, text: 'Think about earlier values.' }] };
  const failed = { ...result, mode: 'submit', status: 'failed',
    results: [{ ...result.results[0], passed: false, status: 'Wrong answer' }] };
  const api = withLearning({
    getLearning: vi.fn().mockResolvedValueOnce(empty).mockResolvedValue(hinted),
    savePlan: vi.fn().mockResolvedValue(savedLearning),
    revealHint: vi.fn().mockResolvedValue(hinted),
    startAttempt: vi.fn().mockResolvedValue(failed),
    saveReflection: vi.fn().mockResolvedValue({ ...hinted, reflection: { attemptId: 'saved', status: 'failed' } }),
  });
  render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save plan' })).toBeDisabled());
  expect(screen.queryByLabelText('Python solution editor')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  expect(screen.queryByText('Optional self-review: dry-run your plan')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Request hint/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Test feedback' })).not.toBeInTheDocument();
  await user.type(screen.getByLabelText(/In your own words/), savedLearning.restatement);
  await user.type(screen.getByLabelText(/Your approach or pseudocode/), savedLearning.plan);
  await user.click(screen.getByRole('button', { name: 'Save plan' }));
  await screen.findByText(/Plan saved/);
  await screen.findByLabelText('Python solution editor');
  expect(screen.getByText('Optional self-review: dry-run your plan').parentElement).not.toHaveAttribute('open');
  expect(screen.queryByText('Think about earlier values.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Request hint tier 1' }));
  expect(await screen.findByText('Think about earlier values.')).toBeInTheDocument();
  expect(api.revealHint).toHaveBeenCalledWith(problem.id, 1);
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  await screen.findByRole('heading', { name: 'Reflect on your next step' });
  await user.type(screen.getByLabelText('Which pattern did you use?'), 'Set membership');
  await user.type(screen.getByLabelText('What might explain the failed tests?'), 'Forgot to insert');
  await user.type(screen.getByLabelText(/What edge case or improvement/), 'Check all-distinct input');
  await user.click(screen.getByRole('button', { name: 'Save reflection' }));
  await screen.findByText(/Reflection saved with this submission/);
  expect(api.saveReflection).toHaveBeenCalledWith(problem.id, {
    attemptId: 'saved', pattern: 'Set membership', reasoning: 'Forgot to insert', nextStep: 'Check all-distinct input',
  });
});

it('never offers hint requests for the transfer assessment', async () => {
  render(<Workspace problem={{ ...problem, hintCount: 0, assessment: 'transfer' }} api={withLearning({})} onBack={vi.fn()} />);
  expect(await screen.findByText(/Hint-free transfer:/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Request hint/ })).not.toBeInTheDocument();
});

it('runs plain study tasks without plan or hint support, while transfer still requires planning', async () => {
  const user = userEvent.setup();
  const api = { startAttempt: vi.fn().mockResolvedValue(result), getLearning: vi.fn().mockResolvedValue({ ...savedLearning, plan: '' }) };
  const { unmount } = render(<Workspace problem={problem} api={api} studyCondition="plain" onBack={vi.fn()} />);
  await screen.findByLabelText('Python solution editor');
  expect(screen.queryByRole('heading', { name: 'Plan before code' })).not.toBeInTheDocument();
  expect(api.getLearning).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Run samples' }));
  expect(api.startAttempt).toHaveBeenCalledTimes(1);
  unmount();
  render(<Workspace problem={{ ...problem, hintCount: 0 }} api={api} studyCondition="transfer" onBack={vi.fn()} />);
  await screen.findByText(/Hint-free transfer:/);
  expect(screen.queryByRole('button', { name: 'Submit' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Request hint/ })).not.toBeInTheDocument();
});

it('saves and restores a private manual plan review without claiming correctness, and invalidates it when notes change', async () => {
  const user = userEvent.setup();
  const review = {
    dryRuns: [
      { input: '[1,2,1]', expected: 'true', trace: 'Remember 1 then 2; detect 1.' },
      { input: '[]', expected: 'false', trace: 'No iterations; return false.' },
    ],
    edgeCase: 'Empty input returns false.',
    reasoning: 'The set contains exactly the values visited earlier.',
  };
  const api = withLearning({
    savePlan: vi.fn().mockImplementation(async (_id, notes) => ({ ...savedLearning, ...notes, review: notes.review ?? null })),
  });
  const { unmount } = render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await screen.findByText(/Plan saved - not checked for correctness/);
  await user.click(screen.getByText('Optional self-review: dry-run your plan'));
  expect(screen.getByRole('button', { name: 'Save self-review' })).toBeDisabled();
  for (const [index, row] of review.dryRuns.entries()) {
    await user.type(screen.getByLabelText(`Dry run ${index + 1} input`), row.input.replaceAll('[', '[['));
    await user.type(screen.getByLabelText(`Dry run ${index + 1} expected output`), row.expected);
    await user.type(screen.getByLabelText(`Dry run ${index + 1} trace and result`), row.trace);
  }
  await user.type(screen.getByLabelText(/Which edge case could break/), review.edgeCase);
  await user.type(screen.getByLabelText(/Why should it work for every valid input/), review.reasoning);
  await user.click(screen.getByRole('button', { name: 'Save self-review' }));
  await screen.findByText(/Self-review saved privately.*correctness has not been verified/);
  expect(api.savePlan).toHaveBeenCalledWith(problem.id, { restatement: savedLearning.restatement, plan: savedLearning.plan, review });
  unmount();
  api.getLearning.mockResolvedValue({ ...savedLearning, review });
  render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await screen.findByText(/Self-review saved privately/);
  await user.click(screen.getByText('Optional self-review: dry-run your plan'));
  expect(screen.getByLabelText('Dry run 1 input')).toHaveValue('[1,2,1]');
  const editor = await screen.findByLabelText('Python solution editor');
  await user.clear(editor);
  await user.type(editor, 'print(True)');
  await user.type(screen.getByLabelText(/Your approach or pseudocode/), ' Revised.');
  expect(screen.queryByLabelText('Dry run 1 input')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Python solution editor')).not.toBeInTheDocument();
  expect(screen.queryByText(/Self-review saved privately/)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save self-review' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Save plan' }));
  await screen.findByText(/Plan saved - not checked for correctness/);
  expect(api.savePlan.mock.lastCall[1]).not.toHaveProperty('review');
  expect(await screen.findByLabelText('Python solution editor')).toHaveValue('print(True)');
  await user.click(screen.getByText('Optional self-review: dry-run your plan'));
  expect(screen.getByLabelText('Dry run 1 input')).toHaveValue('');
  expect(screen.getByRole('button', { name: 'Save self-review' })).toBeDisabled();
});

it('unlocks coding after the server trims a saved plan and explains terms without giving a solution', async () => {
  const user = userEvent.setup();
  const api = withLearning({
    getLearning: vi.fn().mockResolvedValue({ ...savedLearning, restatement: '', plan: '' }),
    savePlan: vi.fn().mockResolvedValue(savedLearning),
  });
  render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await user.click(screen.getByText('Python terms and prerequisites'));
  expect(screen.getByText(/A position in a list or string, counting from zero/)).toBeVisible();
  await user.type(screen.getByLabelText(/In your own words/), ` ${savedLearning.restatement} `);
  await user.type(screen.getByLabelText(/Your approach or pseudocode/), ` ${savedLearning.plan} `);
  await user.click(screen.getByRole('button', { name: 'Save plan' }));
  expect(await screen.findByLabelText('Python solution editor')).not.toHaveAttribute('readonly');
  expect(screen.getByLabelText(/Your approach or pseudocode/)).toHaveValue(savedLearning.plan);
});
