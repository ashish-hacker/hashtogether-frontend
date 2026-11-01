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
  starterCode: 'print(false)', hiddenTestCount: 1,
  samples: [{ name: 'Duplicate', stdin: '[1,1]', expected: 'true', explanation: '1 repeats.' }],
};
const result = {
  id: 'saved', status: 'passed', mode: 'samples', error: null,
  results: [{ name: 'Duplicate', visible: true, diagnosticsAvailable: true, passed: true, status: 'Accepted', stdin: '[1,1]', expected: 'true', stdout: 'true' }],
};

it('runs edited Python against samples and displays actual returned feedback', async () => {
  const user = userEvent.setup();
  const api = { startAttempt: vi.fn().mockResolvedValue({ ...result, status: 'queued', results: [] }), getAttempt: vi.fn().mockResolvedValue(result) };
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
  const api = { startAttempt: vi.fn().mockRejectedValue(new Error('Provider quota exhausted')) };
  render(<Workspace problem={problem} api={api} onBack={vi.fn()} />);
  await screen.findByLabelText('Python solution editor');
  await user.click(screen.getByRole('button', { name: 'Submit' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Provider quota exhausted');
  expect(api.startAttempt.mock.calls[0][0].mode).toBe('submit');
  expect(screen.queryByText(/tests passed/)).not.toBeInTheDocument();
});

it('resumes status checks after a polling error without resubmitting code', async () => {
  const user = userEvent.setup();
  const api = {
    startAttempt: vi.fn().mockResolvedValue({ ...result, status: 'queued', results: [] }),
    getAttempt: vi.fn().mockRejectedValueOnce(new Error('Temporary connection failure')).mockResolvedValue(result),
  };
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
  const api = {};
  const onBack = vi.fn();
  const { rerender } = render(<Workspace problem={problem} api={api} onBack={onBack} theme="light" />);
  const editor = await screen.findByLabelText('Python solution editor');
  await user.clear(editor);
  await user.type(editor, 'print(True)');
  rerender(<Workspace problem={problem} api={api} onBack={onBack} theme="dark" />);
  expect(editor).toHaveAttribute('data-editor-theme', 'vs-dark');
  expect(editor).toHaveValue('print(True)');
});
