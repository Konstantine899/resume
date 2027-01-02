import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AuthModalProps } from '../AuthModal/AuthModal';
import { AuthButtons } from './AuthButtons';

const authModalRender = vi.hoisted(() => vi.fn());

vi.mock('../AuthModal/AuthModal', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../AuthModal/AuthModal')>();
  const MockedAuthModal = (props: AuthModalProps) => {
    authModalRender(props);
    return <actual.AuthModal {...props} />;
  };
  MockedAuthModal.displayName = 'MockedAuthModal';
  return { ...actual, AuthModal: MockedAuthModal, default: MockedAuthModal };
});

// The anonymous branch renders outside a Redux Provider; the real forms call
// useDispatch, so stub them to keep this branch testable.
vi.mock('../LoginForm/LoginForm', () => ({
  LoginForm: () => <form data-testid="login-form" />,
}));
vi.mock('../RegisterForm/RegisterForm', () => ({
  RegisterForm: () => <form data-testid="register-form" />,
}));

const lastModalProps = () => {
  const { calls } = authModalRender.mock;
  return calls[calls.length - 1]?.[0];
};

describe('AuthButtons (anonymous path)', () => {
  beforeEach(() => {
    authModalRender.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('does not load or mount AuthModal while closed', () => {
    render(<AuthButtons />);

    expect(screen.getByTestId('auth-login-open')).toBeInTheDocument();
    expect(screen.getByTestId('auth-register-open')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(authModalRender).not.toHaveBeenCalled();
  });

  it('lazily loads and opens the login modal from the login trigger', async () => {
    const user = userEvent.setup();
    render(<AuthButtons />);

    await user.click(screen.getByTestId('auth-login-open'));

    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(authModalRender).toHaveBeenCalled();
    expect(lastModalProps()).toMatchObject({ open: true, variant: 'login' });
  });

  it('lazily loads and opens the register modal from the register trigger', async () => {
    const user = userEvent.setup();
    render(<AuthButtons />);

    await user.click(screen.getByTestId('auth-register-open'));

    expect(await screen.findByTestId('register-form')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(lastModalProps()).toMatchObject({ open: true, variant: 'register' });
  });

  it('keeps the modal mounted after close, restores focus and reopens with the new variant', async () => {
    const user = userEvent.setup();
    render(<AuthButtons />);
    const registerTrigger = screen.getByTestId('auth-register-open');
    registerTrigger.focus();

    await user.click(registerTrigger);
    expect(await screen.findByTestId('register-form')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close modal' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(authModalRender).toHaveBeenCalled();
    expect(lastModalProps()).toMatchObject({ open: false });
    expect(document.activeElement).toBe(registerTrigger);

    await user.click(screen.getByTestId('auth-login-open'));
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(lastModalProps()).toMatchObject({ open: true, variant: 'login' });
  });

  it('restores focus to the trigger when closed with Escape', async () => {
    const user = userEvent.setup();
    render(<AuthButtons />);
    const loginTrigger = screen.getByTestId('auth-login-open');
    loginTrigger.focus();

    await user.click(loginTrigger);
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(lastModalProps()).toMatchObject({ open: false });
    expect(document.activeElement).toBe(loginTrigger);
  });
});
