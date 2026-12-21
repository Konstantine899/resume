// ============================================
// SessionExpiryListener tests (E3)
// ============================================

import { act, render } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { AuthUser } from '@/shared/api';
import type { ToastContextType } from '@/shared/lib/contexts/ToastContext';
import { ToastContext } from '@/shared/lib/contexts/ToastContext';
import { authReducer, signedOut, userSet } from '../../model/slices/authSlice';
import { SessionExpiryListener } from './SessionExpiryListener';

const USER: AuthUser = {
  id: '1',
  email: 'a@b.c',
  role: 'admin',
  theme: 'light',
  language: 'en',
};

const makeStore = (user: AuthUser | null = USER) =>
  configureStore({
    reducer: { auth: authReducer },
    preloadedState: { auth: { user } },
  });

const makeToast = () => {
  const addToast = vi.fn();
  const value = {
    addToast,
    removeToast: vi.fn(),
    clearAll: vi.fn(),
    promise: vi.fn(),
  } as unknown as ToastContextType;
  return { addToast, value };
};

const renderListener = (
  store: ReturnType<typeof makeStore>,
  toast?: ReturnType<typeof makeToast>
) => {
  const tree = (
    <Provider store={store}>
      {toast ? (
        <ToastContext.Provider value={toast.value}>
          <SessionExpiryListener />
        </ToastContext.Provider>
      ) : (
        <SessionExpiryListener />
      )}
    </Provider>
  );
  return render(tree);
};

const fireUnauthorized = (hadSession = true) => {
  act(() => {
    window.dispatchEvent(
      new CustomEvent('unauthorized', {
        detail: { hadSession },
      })
    );
  });
};

const fireUnauthorizedWithoutDetail = () => {
  act(() => {
    window.dispatchEvent(
      new CustomEvent('unauthorized', {
        detail: undefined,
      })
    );
  });
};

describe('SessionExpiryListener', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a localized session-expired toast and opens the login modal once', () => {
    const store = makeStore(USER);
    const toast = makeToast();
    renderListener(store, toast);

    fireUnauthorized();
    fireUnauthorized();

    expect(toast.addToast).toHaveBeenCalledTimes(1);
    expect(toast.addToast).toHaveBeenCalledWith({
      message: { key: 'sessionExpired' },
      type: 'warning',
    });
    expect(store.getState().auth.authModalOpen).toBe(true);
  });

  it('handles the real sequence: signedOut state transition then unauthorized event', () => {
    const store = makeStore(USER);
    const toast = makeToast();
    renderListener(store, toast);

    act(() => {
      store.dispatch(signedOut());
    });
    expect(store.getState().auth.user).toBeNull();

    fireUnauthorized(true);

    expect(toast.addToast).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.authModalOpen).toBe(true);
  });

  it('ignores unauthorized events when there is no authenticated session', () => {
    const store = makeStore(null);
    const toast = makeToast();
    renderListener(store, toast);

    fireUnauthorized(false);
    fireUnauthorizedWithoutDetail();

    expect(toast.addToast).not.toHaveBeenCalled();
    expect(store.getState().auth.authModalOpen).toBeUndefined();
  });

  it('keeps the modal closed for an anonymous bootstrap 401 sequence', () => {
    const store = makeStore(null);
    const toast = makeToast();
    renderListener(store, toast);

    act(() => {
      store.dispatch(signedOut());
    });
    fireUnauthorized(false);

    expect(toast.addToast).not.toHaveBeenCalled();
    expect(store.getState().auth.authModalOpen).toBe(false);
  });

  it('resets dedupe after a new login and works again', () => {
    const store = makeStore(USER);
    const toast = makeToast();
    renderListener(store, toast);

    fireUnauthorized();
    expect(toast.addToast).toHaveBeenCalledTimes(1);

    act(() => {
      store.dispatch(signedOut());
    });
    act(() => {
      store.dispatch(userSet(USER));
    });
    fireUnauthorized();

    expect(toast.addToast).toHaveBeenCalledTimes(2);
  });

  it('removes the window listener on unmount', () => {
    const store = makeStore(USER);
    const toast = makeToast();
    const { unmount } = renderListener(store, toast);

    unmount();
    fireUnauthorized();

    expect(toast.addToast).not.toHaveBeenCalled();
    expect(store.getState().auth.authModalOpen).toBeUndefined();
  });

  it('is safe without a store or toast provider', () => {
    const store = makeStore(USER);
    const withStore = render(
      <Provider store={store}>
        <SessionExpiryListener />
      </Provider>
    );

    expect(() => fireUnauthorized()).not.toThrow();
    expect(store.getState().auth.authModalOpen).toBe(true);
    withStore.unmount();

    const bare = render(<SessionExpiryListener />);
    expect(() => fireUnauthorized()).not.toThrow();
    bare.unmount();
  });
});
