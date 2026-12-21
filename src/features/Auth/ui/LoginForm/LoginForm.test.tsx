import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LoginForm } from './LoginForm';

const mocks = vi.hoisted(() => ({
  dispatch: vi.fn(),
}));

vi.mock('react-redux', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-redux')>();
  return {
    ...actual,
    useDispatch: () => mocks.dispatch,
  };
});

vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}));

describe('LoginForm password visibility toggle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a toggle button and starts with a hidden password input', () => {
    render(<LoginForm />);

    const passwordInput = screen.getByLabelText('auth.password') as HTMLInputElement;
    // t() echoes the key in this fixture, so the accessible name is the key.
    const toggle = screen.getByRole('button', { name: 'auth.showPassword' });

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(toggle).toHaveAttribute('type', 'button');
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
  });

  it('switches to text and flips aria-pressed on click, then reverts', async () => {
    const user = userEvent.setup();
    render(<LoginForm />);

    const passwordInput = screen.getByLabelText('auth.password') as HTMLInputElement;

    await user.click(screen.getByRole('button', { name: 'auth.showPassword' }));

    expect(passwordInput).toHaveAttribute('type', 'text');
    const hideToggle = screen.getByRole('button', { name: 'auth.hidePassword' });
    expect(hideToggle).toHaveAttribute('aria-pressed', 'true');

    await user.click(hideToggle);

    expect(passwordInput).toHaveAttribute('type', 'password');
    const showToggle = screen.getByRole('button', { name: 'auth.showPassword' });
    expect(showToggle).toHaveAttribute('aria-pressed', 'false');
  });

  it('retains the typed value across the toggle and does not submit the form', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(<LoginForm onSuccess={onSuccess} />);

    const emailInput = screen.getByLabelText('auth.email');
    const passwordInput = screen.getByLabelText('auth.password');

    await user.type(emailInput, 'user@example.com');
    await user.type(passwordInput, 'secret123');

    await user.click(screen.getByRole('button', { name: 'auth.showPassword' }));

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(passwordInput).toHaveValue('secret123');

    await user.click(screen.getByRole('button', { name: 'auth.hidePassword' }));

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveValue('secret123');
    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
