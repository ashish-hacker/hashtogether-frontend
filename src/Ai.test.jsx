import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import AiProvider from './AiProvider.jsx';
import AiFeedback from './AiFeedback.jsx';
import { AiContext } from './ai-context.js';

const key = 'test-key-not-a-real-credential';
const problem = { id: 'duplicate-detection', title: 'Duplicate Detection', statement: 'Find duplicates.' };
const learning = { restatement: 'Find repeats.', plan: 'Remember previous values.' };
const connection = { provider: 'openai', apiKey: key, model: 'gpt-5-mini', version: 1 };
const feedback = { observations: ['Consider the order of operations.'], questions: ['What about empty input?'], nextStep: 'Trace the plan.' };

it('connects only after credential consent, stores nothing in browser storage, and forgets the connection on disconnect/remount', async () => {
  const user = userEvent.setup();
  const api = { connectAi: vi.fn().mockResolvedValue({ models: ['gemini-2.5-flash'] }) };
  const local = vi.spyOn(Storage.prototype, 'setItem');
  const { unmount } = render(<AiProvider api={api}><p>Practice</p></AiProvider>);
  await user.click(screen.getByRole('button', { name: 'AI connections' }));
  await user.type(screen.getByLabelText('Your API key'), key);
  expect(screen.getByRole('button', { name: 'Connect API key' })).toBeDisabled();
  await user.click(screen.getByLabelText(/I consent to sending this key/));
  await user.click(screen.getByRole('button', { name: 'Connect API key' }));
  await screen.findByText(/API key accepted for model listing/);
  expect(api.connectAi).toHaveBeenCalledWith({ provider: 'gemini', apiKey: key, consent: true }, expect.any(AbortSignal));
  expect(local).not.toHaveBeenCalled();
  expect(screen.queryByDisplayValue(key)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Disconnect AI' }));
  expect(screen.getByLabelText('Your API key')).toHaveValue('');
  unmount();
  render(<AiProvider api={api}><p>Practice</p></AiProvider>);
  await user.click(screen.getByRole('button', { name: 'AI connections' }));
  expect(screen.getByLabelText('Your API key')).toHaveValue('');
});

it('previews exact learner content, requires new sharing consent, sends no hidden tests, and renders advisory text safely', async () => {
  const user = userEvent.setup();
  const api = { analyzeAi: vi.fn().mockResolvedValue({ feedback, advisory: true }) };
  const source = 'seen = set()\nprint(False)';
  render(<AiContext.Provider value={{ connection }}><AiFeedback api={api} problem={problem} learning={learning} source={source} /></AiContext.Provider>);
  expect(screen.queryByRole('button', { name: 'Request AI feedback' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Preview content for AI' }));
  expect(screen.getByRole('heading', { name: 'Problem: Duplicate Detection' })).toBeInTheDocument();
  expect(screen.getByText(problem.statement)).toBeInTheDocument();
  expect(screen.getByText(learning.restatement)).toBeInTheDocument();
  expect(screen.getByText(learning.plan)).toBeInTheDocument();
  expect(screen.getByText(/seen = set\(\)/).textContent).toBe(source);
  expect(screen.queryByText(/"source":/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Request AI feedback' })).toBeDisabled();
  await user.click(screen.getByLabelText(/I consent to sharing the previewed content/));
  await user.click(screen.getByRole('button', { name: 'Request AI feedback' }));
  await screen.findByText('Trace the plan.');
  expect(api.analyzeAi.mock.lastCall[0]).toEqual({
    provider: connection.provider, apiKey: key, model: connection.model,
    consent: true, problemId: problem.id,
    input: { problem: { title: problem.title, statement: problem.statement }, ...learning, source },
  });
});

it('invalidates consent when code changes and never offers AI within study/transfer workspaces', async () => {
  const user = userEvent.setup();
  const api = { analyzeAi: vi.fn() };
  const renderFeedback = (source, studyCondition, selected = problem) => <AiContext.Provider value={{ connection }}>
    <AiFeedback api={api} problem={selected} learning={learning} source={source} studyCondition={studyCondition} />
  </AiContext.Provider>;
  const { rerender } = render(renderFeedback('print(False)'));
  await user.click(screen.getByRole('button', { name: 'Preview content for AI' }));
  await user.click(screen.getByLabelText(/I consent to sharing the previewed content/));
  rerender(renderFeedback('print(True)'));
  expect(screen.getByRole('button', { name: 'Request AI feedback' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Preview content for AI' }));
  expect(screen.getByLabelText(/I consent to sharing the previewed content/)).not.toBeChecked();
  for (const condition of ['plain', 'scaffolded', 'transfer']) {
    rerender(renderFeedback('print(True)', condition));
    expect(screen.queryByRole('heading', { name: 'Optional AI coaching' })).not.toBeInTheDocument();
  }
  rerender(renderFeedback('print(True)', undefined, { ...problem, assessment: 'transfer' }));
  expect(screen.queryByRole('heading', { name: 'Optional AI coaching' })).not.toBeInTheDocument();
  expect(api.analyzeAi).not.toHaveBeenCalled();
});

it('clears displayed feedback on disconnect and does not automatically retry provider errors', async () => {
  const user = userEvent.setup();
  const api = { analyzeAi: vi.fn().mockRejectedValue(new Error('Provider quota reached')) };
  const { rerender } = render(<AiContext.Provider value={{ connection }}><AiFeedback api={api} problem={problem} learning={learning} source="" /></AiContext.Provider>);
  await user.click(screen.getByRole('button', { name: 'Preview content for AI' }));
  await user.click(screen.getByLabelText(/I consent to sharing the previewed content/));
  await user.click(screen.getByRole('button', { name: 'Request AI feedback' }));
  await screen.findByText('Provider quota reached');
  await waitFor(() => expect(api.analyzeAi).toHaveBeenCalledTimes(1));
  rerender(<AiContext.Provider value={{ connection: null }}><AiFeedback api={api} problem={problem} learning={learning} source="" /></AiContext.Provider>);
  expect(screen.queryByRole('button', { name: 'Request AI feedback' })).not.toBeInTheDocument();
});

it('shows provider-specific key instructions and connects Groq through the existing secure field', async () => {
  const user = userEvent.setup();
  const api = { connectAi: vi.fn().mockResolvedValue({ models: ['llama-3.3-70b-versatile'] }) };
  render(<AiProvider api={api}><p>Practice</p></AiProvider>);
  await user.click(screen.getByRole('button', { name: 'AI connections' }));
  await user.click(screen.getByText('How to get an API key'));
  expect(screen.getByRole('link', { name: 'Open Google AI Studio' })).toHaveAttribute('href', 'https://aistudio.google.com/apikey');
  await user.selectOptions(screen.getByLabelText('AI provider'), 'openai');
  expect(screen.getByRole('link', { name: 'Open OpenAI API keys' })).toHaveAttribute('href', 'https://platform.openai.com/api-keys');
  await user.selectOptions(screen.getByLabelText('AI provider'), 'groq');
  expect(screen.getByRole('link', { name: 'Open Groq Console API keys' })).toHaveAttribute('href', 'https://console.groq.com/keys');
  expect(screen.getByText(/key is not unlimited free access/)).toBeInTheDocument();
  await user.type(screen.getByLabelText('Your API key'), key);
  await user.click(screen.getByLabelText(/I consent to sending this key/));
  await user.click(screen.getByRole('button', { name: 'Connect API key' }));
  await screen.findByText(/API key accepted for model listing/);
  expect(api.connectAi.mock.lastCall[0]).toEqual({ provider: 'groq', apiKey: key, consent: true });
  expect(screen.getByLabelText('AI model')).toHaveValue('llama-3.3-70b-versatile');
});
