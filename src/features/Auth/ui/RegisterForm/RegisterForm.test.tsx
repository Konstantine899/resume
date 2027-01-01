import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RegisterForm } from './RegisterForm';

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

describe('RegisterForm password visibility toggles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders a distinct toggle for each password field and starts both hidden', () => {
    render(<RegisterForm />);

    const passwordInput = screen.getByLabelText('auth.password') as HTMLInputElement;
    const confirmInput = screen.getByLabelText('auth.confirmPassword') as HTMLInputElement;

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(confirmInput).toHaveAttribute('type', 'password');

    // t() echoes the key in this fixture, so the accessible names are the keys.
    const passwordToggle = screen.getByRole('button', { name: 'auth.showPassword' });
    const confirmToggle = screen.getByRole('button', { name: 'auth.showConfirmPassword' });

    // Screen-reader users must be able to tell the two toggles apart.
    expect(passwordToggle).not.toBe(confirmToggle);
    expect(passwordToggle).toHaveAccessibleName('auth.showPassword');
    expect(confirmToggle).toHaveAccessibleName('auth.showConfirmPassword');

    for (const toggle of [passwordToggle, confirmToggle]) {
      expect(toggle).toHaveAttribute('type', 'button');
      expect(toggle).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('toggles each field independently', async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    const passwordInput = screen.getByLabelText('auth.password') as HTMLInputElement;
    const confirmInput = screen.getByLabelText('auth.confirmPassword') as HTMLInputElement;

    await user.click(screen.getByRole('button', { name: 'auth.showPassword' }));

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(confirmInput).toHaveAttribute('type', 'password');

    const passwordHideToggle = screen.getByRole('button', { name: 'auth.hidePassword' });
    expect(passwordHideToggle).toHaveAttribute('aria-pressed', 'true');
    const confirmStillShowToggle = screen.getByRole('button', { name: 'auth.showConfirmPassword' });
    expect(confirmStillShowToggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(confirmStillShowToggle);

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(confirmInput).toHaveAttribute('type', 'text');
    const confirmHideToggle = screen.getByRole('button', { name: 'auth.hideConfirmPassword' });
    expect(confirmHideToggle).toHaveAttribute('aria-pressed', 'true');

    await user.click(passwordHideToggle);

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(confirmInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'auth.showPassword' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );

    await user.click(confirmHideToggle);

    expect(confirmInput).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'auth.showConfirmPassword' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('retains both typed values across toggles and does not submit the form', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(<RegisterForm onSuccess={onSuccess} />);

    const emailInput = screen.getByLabelText('auth.email');
    const passwordInput = screen.getByLabelText('auth.password');
    const confirmInput = screen.getByLabelText('auth.confirmPassword');

    await user.type(emailInput, 'user@example.com');
    await user.type(passwordInput, 'secret123');
    await user.type(confirmInput, 'secret123');

    await user.click(screen.getByRole('button', { name: 'auth.showPassword' }));
    await user.click(screen.getByRole('button', { name: 'auth.showConfirmPassword' }));

    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(confirmInput).toHaveAttribute('type', 'text');
    expect(passwordInput).toHaveValue('secret123');
    expect(confirmInput).toHaveValue('secret123');

    await user.click(screen.getByRole('button', { name: 'auth.hidePassword' }));
    await user.click(screen.getByRole('button', { name: 'auth.hideConfirmPassword' }));

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(confirmInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveValue('secret123');
    expect(confirmInput).toHaveValue('secret123');
    expect(mocks.dispatch).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
