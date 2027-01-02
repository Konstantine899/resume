import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { authReducer } from '../../model/slices/authSlice';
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

const makeStore = () => configureStore({ reducer: { auth: authReducer } });

const renderConnected = () => {
  const store = makeStore();
  render(
    <Provider store={store}>
      <AuthButtons />
    </Provider>
  );
  return store;
};

const lastModalProps = () => {
  const { calls } = authModalRender.mock;
  return calls[calls.length - 1]?.[0];
};

describe('AuthButtons', () => {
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
    expect(screen.queryByTestId('login-form')).not.toBeInTheDocument();
    expect(authModalRender).not.toHaveBeenCalled();
  });

  it('does not load or mount AuthModal while closed in the connected path', () => {
    renderConnected();

    expect(screen.getByTestId('auth-login-open')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(authModalRender).not.toHaveBeenCalled();
  });

  it('lazily loads and opens the login modal from the login trigger', async () => {
    const user = userEvent.setup();
    const store = renderConnected();

    await user.click(screen.getByTestId('auth-login-open'));

    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(store.getState().auth.authModalOpen).toBe(true);
    expect(authModalRender).toHaveBeenCalled();
    expect(lastModalProps()).toMatchObject({ open: true, variant: 'login' });
  });

  it('lazily loads and opens the register modal from the register trigger', async () => {
    const user = userEvent.setup();
    renderConnected();

    await user.click(screen.getByTestId('auth-register-open'));

    expect(await screen.findByTestId('register-form')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(lastModalProps()).toMatchObject({ open: true, variant: 'register' });
  });

  it('syncs the connected modal with authModalOpen, restores focus and resets the variant on close', async () => {
    const user = userEvent.setup();
    const store = renderConnected();
    const registerTrigger = screen.getByTestId('auth-register-open');
    registerTrigger.focus();

    await user.click(registerTrigger);
    expect(await screen.findByTestId('register-form')).toBeInTheDocument();
    expect(store.getState().auth.authModalOpen).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Close modal' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(store.getState().auth.authModalOpen).toBe(false);
    expect(lastModalProps()).toMatchObject({ open: false });
    expect(document.activeElement).toBe(registerTrigger);

    await user.click(screen.getByTestId('auth-login-open'));
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(lastModalProps()).toMatchObject({ open: true, variant: 'login' });
  });

  it('restores focus to the trigger when closed with Escape', async () => {
    const user = userEvent.setup();
    renderConnected();
    const loginTrigger = screen.getByTestId('auth-login-open');
    loginTrigger.focus();

    await user.click(loginTrigger);
    expect(await screen.findByTestId('login-form')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.activeElement).toBe(loginTrigger);
  });
});
