import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import Results from './Results.jsx';

it('displays sample diagnostics but withholds full-suite raw output', async () => {
  const user = userEvent.setup();
  const result = { name: 'Sample', visible: true, diagnosticsAvailable: false, passed: false, status: 'Wrong answer', stdin: '[1,1]', expected: 'true', stdout: 'hidden input leaked by learner', stderr: 'hidden diagnostics' };
  const { rerender } = render(<Results attempt={{ status: 'failed', mode: 'submit', results: [result] }} />);
  await user.click(screen.getByText(/Sample - Wrong answer/));
  expect(screen.getByText(/Full-suite diagnostics are withheld/)).toBeInTheDocument();
  expect(screen.queryByText('hidden input leaked by learner')).not.toBeInTheDocument();
  expect(screen.queryByText('hidden diagnostics')).not.toBeInTheDocument();
  rerender(<Results attempt={{ status: 'failed', mode: 'samples', results: [{ ...result, diagnosticsAvailable: true, stdout: 'false', stderr: '' }] }} />);
  expect(screen.getByText('false')).toBeInTheDocument();
});
