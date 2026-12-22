// ============================================
// UserAvatarMenu tests (E5)
// ============================================

import { configureStore } from '@reduxjs/toolkit';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiSlice, authToken } from '@/shared/api';
import type { AuthUser } from '@/shared/api';
import type { AboutContent } from '@/entities/AboutContent';
import { mediaUrl } from '@/shared/lib/media';
import { storeReducers } from '@/storeReducers';
import { userSet } from '../../model/slices/authSlice';
import { UserAvatarMenu } from './UserAvatarMenu';
import type { UserAvatarMenuProps } from './UserAvatarMenu';

const apiMocks = vi.hoisted(() => ({
  getPublicSiteSettingsInitiate: vi.fn(),
  updatePreferencesInitiate: vi.fn(),
  logoutInitiate: vi.fn(),
  publicSiteSettingsQueryState: {
    data: null,
    status: 'uninitialized',
  } as {
    data?: { resumeUrl?: string | null } | null;
    status?: string;
    error?: unknown;
  },
}));

const themeMock = vi.hoisted(() => ({
  theme: 'light' as 'light' | 'dark',
  toggleTheme: vi.fn(),
}));

const languageMock = vi.hoisted(() => ({
  language: 'en' as 'en' | 'ru',
  setLanguage: vi.fn(),
  t: (key: string) => key,
}));

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  const endpoints = actual.apiSlice.endpoints;
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...endpoints,
        getPublicSiteSettings: {
          ...endpoints.getPublicSiteSettings,
          initiate:
            apiMocks.getPublicSiteSettingsInitiate as unknown as typeof endpoints.getPublicSiteSettings.initiate,
          select: (() => {
            const selector = (_state: unknown) => apiMocks.publicSiteSettingsQueryState;
            return selector;
          }) as unknown as typeof endpoints.getPublicSiteSettings.select,
        },
        updatePreferences: {
          ...endpoints.updatePreferences,
          initiate:
            apiMocks.updatePreferencesInitiate as unknown as typeof endpoints.updatePreferences.initiate,
        },
        logout: {
          ...endpoints.logout,
          initiate: apiMocks.logoutInitiate as unknown as typeof endpoints.logout.initiate,
        },
      },
    },
  };
});

vi.mock('@/shared/lib/contexts/ThemeContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/lib/contexts/ThemeContext')>();
  return {
    ...actual,
    useTheme: () => ({
      theme: themeMock.theme,
      toggleTheme: themeMock.toggleTheme,
    }),
  };
});

vi.mock('@/shared/lib/i18n/hooks', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/lib/i18n/hooks')>();
  return {
    ...actual,
    useLanguage: () => ({
      language: languageMock.language,
      setLanguage: languageMock.setLanguage,
      t: languageMock.t,
    }),
  };
});

const USER: AuthUser = {
  id: '1',
  email: 'user@example.com',
  role: 'user',
  theme: 'light',
  language: 'en',
};

const PORTRAIT_SRC = '/portrait.jpg';

const ABOUT_WITH_PORTRAIT: AboutContent = {
  fullName: 'Test User',
  descriptions: [],
  stats: {},
  ctaLabel: null,
  portrait: PORTRAIT_SRC,
};

const thunkOf =
  <T,>(factory: () => Promise<T>) =>
  () => ({ unwrap: factory, abort: vi.fn(), unsubscribe: vi.fn() });

const createTestStore = (options: { user?: AuthUser | null; about?: AboutContent | null } = {}) => {
  const { user = USER, about = null } = options;
  const store = configureStore({
    reducer: storeReducers,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
    preloadedState: about ? { aboutContent: about } : undefined,
  });
  if (user) {
    store.dispatch(userSet(user));
  }
  return store;
};

type TestStore = ReturnType<typeof createTestStore>;

const renderMenu = (
  options: {
    store?: TestStore;
    /** Seeds the auth slice when the store is created by this helper. */
    user?: AuthUser | null;
    /** Passes the `user` prop explicitly (AuthButtons override path). */
    userProp?: AuthUser | null;
    about?: AboutContent | null;
    isAdmin?: boolean;
  } = {}
) => {
  const store = options.store ?? createTestStore({ user: options.user, about: options.about });
  const props: UserAvatarMenuProps = {};
  if (options.isAdmin !== undefined) {
    props.isAdmin = options.isAdmin;
  }
  if (options.userProp !== undefined) {
    props.user = options.userProp;
  }
  const result = render(
    <Provider store={store}>
      <MemoryRouter>
        <UserAvatarMenu {...props} />
      </MemoryRouter>
    </Provider>
  );
  return { ...result, store };
};

const openMenu = async (clicker: ReturnType<typeof userEvent.setup>, email = USER.email) => {
  await clicker.click(screen.getByRole('button', { name: email }));
  return screen.getByTestId('popover-content');
};

const flushMacrotask = async () => {
  await act(async () => {
    await new Promise<void>((resolve) => {
      setTimeout(() => resolve(), 0);
    });
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  authToken.clearAccessToken();
  localStorage.clear();
  themeMock.theme = 'light';
  languageMock.language = 'en';
  apiMocks.publicSiteSettingsQueryState = { data: null, status: 'uninitialized' };
  apiMocks.getPublicSiteSettingsInitiate.mockReset().mockReturnValue(
    thunkOf(
      () =>
        new Promise<{ resumeUrl: string | null }>(() => {
          // Pending by default; resume-link tests resolve/reject it explicitly.
        })
    )
  );
  apiMocks.updatePreferencesInitiate
    .mockReset()
    .mockReturnValue(thunkOf(() => Promise.resolve(USER)));
  apiMocks.logoutInitiate.mockReset().mockReturnValue(thunkOf(() => Promise.resolve(undefined)));
});

afterEach(() => {
  authToken.clearAccessToken();
  localStorage.clear();
  vi.clearAllMocks();
});

describe('UserAvatarMenu: rendering and portal', () => {
  it('renders nothing without a user', () => {
    const { container } = renderMenu({ user: null });

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: USER.email })).not.toBeInTheDocument();
    expect(apiMocks.updatePreferencesInitiate).not.toHaveBeenCalled();
  });

  it('renders no theme/language controls and makes no preference calls without a user', () => {
    renderMenu({ user: null });

    expect(screen.queryByTestId('theme-toggle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('language-toggle')).not.toBeInTheDocument();
    expect(themeMock.toggleTheme).not.toHaveBeenCalled();
    expect(languageMock.setLanguage).not.toHaveBeenCalled();
    expect(apiMocks.updatePreferencesInitiate).not.toHaveBeenCalled();
  });

  it('mounts the popover content in a portal after opening the trigger', async () => {
    const clicker = userEvent.setup();
    const { container } = renderMenu();

    expect(screen.queryByTestId('popover-content')).not.toBeInTheDocument();

    const content = await openMenu(clicker);

    expect(content).toBeInTheDocument();
    expect(document.body).toContainElement(content);
    expect(container).not.toContainElement(content);
  });

  it('uses the portrait from aboutContent state through mediaUrl', () => {
    renderMenu({ about: ABOUT_WITH_PORTRAIT });

    const image = screen.getByRole('img', { name: USER.email });
    expect(image).toHaveAttribute('src', mediaUrl(PORTRAIT_SRC));
  });
});

describe('UserAvatarMenu: user prop override', () => {
  it('renders from the user prop when the store has no user and still syncs theme preferences', async () => {
    themeMock.theme = 'light';
    const updated: AuthUser = { ...USER, theme: 'dark' };
    apiMocks.updatePreferencesInitiate.mockReturnValue(thunkOf(() => Promise.resolve(updated)));
    const store = createTestStore({ user: null });
    const dispatch = vi.spyOn(store, 'dispatch');
    const clicker = userEvent.setup();
    renderMenu({ store, userProp: USER });

    expect(screen.getByRole('button', { name: USER.email })).toBeInTheDocument();

    await openMenu(clicker);
    await clicker.click(screen.getByTestId('theme-toggle'));

    await waitFor(() =>
      expect(apiMocks.updatePreferencesInitiate).toHaveBeenCalledWith({ theme: 'dark' })
    );
    await waitFor(() => expect(dispatch).toHaveBeenCalledWith(userSet(updated)));
    expect(store.getState().auth.user).toEqual(updated);
    expect(themeMock.toggleTheme).toHaveBeenCalledTimes(1);
  });

  it('renders nothing when the user prop is explicitly null even if the store has a user', () => {
    const { container } = renderMenu({ user: USER, userProp: null });

    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: USER.email })).not.toBeInTheDocument();
    expect(apiMocks.updatePreferencesInitiate).not.toHaveBeenCalled();
  });
});

describe('UserAvatarMenu: authenticated preference sync (E5)', () => {
  it.each([
    { current: 'light', next: 'dark' },
    { current: 'dark', next: 'light' },
  ] as const)(
    'theme toggle $current -> $next updates preferences, dispatches userSet and toggles locally',
    async ({ current, next }) => {
      themeMock.theme = current;
      const updated: AuthUser = { ...USER, theme: next };
      apiMocks.updatePreferencesInitiate.mockReturnValue(thunkOf(() => Promise.resolve(updated)));
      const store = createTestStore({ user: USER });
      const dispatch = vi.spyOn(store, 'dispatch');
      const clicker = userEvent.setup();
      renderMenu({ store });

      await openMenu(clicker);
      await clicker.click(screen.getByTestId('theme-toggle'));

      await waitFor(() => expect(dispatch).toHaveBeenCalledWith(userSet(updated)));
      expect(apiMocks.updatePreferencesInitiate).toHaveBeenCalledWith({ theme: next });
      expect(store.getState().auth.user).toEqual(updated);
      expect(themeMock.toggleTheme).toHaveBeenCalledTimes(1);
    }
  );

  it('does not toggle locally when the server returns the unchanged theme', async () => {
    themeMock.theme = 'light';
    const updated: AuthUser = { ...USER, theme: 'light' };
    apiMocks.updatePreferencesInitiate.mockReturnValue(thunkOf(() => Promise.resolve(updated)));
    const store = createTestStore({ user: USER });
    const dispatch = vi.spyOn(store, 'dispatch');
    const clicker = userEvent.setup();
    renderMenu({ store });

    await openMenu(clicker);
    await clicker.click(screen.getByTestId('theme-toggle'));

    await waitFor(() => expect(dispatch).toHaveBeenCalledWith(userSet(updated)));
    expect(themeMock.toggleTheme).not.toHaveBeenCalled();
  });

  it('still toggles locally on theme PATCH failure without an unhandled rejection', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      apiMocks.updatePreferencesInitiate.mockReturnValue(
        thunkOf(() => Promise.reject(new Error('preferences unavailable')))
      );
      const { store } = renderMenu();
      const clicker = userEvent.setup();

      await openMenu(clicker);
      await clicker.click(screen.getByTestId('theme-toggle'));

      await waitFor(() => expect(themeMock.toggleTheme).toHaveBeenCalledTimes(1));
      expect(apiMocks.updatePreferencesInitiate).toHaveBeenCalledWith({ theme: 'dark' });
      expect(store.getState().auth.user).toEqual(USER);

      await flushMacrotask();
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('language toggle updates preferences, dispatches userSet and switches language', async () => {
    const updated: AuthUser = { ...USER, language: 'ru' };
    apiMocks.updatePreferencesInitiate.mockReturnValue(thunkOf(() => Promise.resolve(updated)));
    const store = createTestStore({ user: USER });
    const dispatch = vi.spyOn(store, 'dispatch');
    const clicker = userEvent.setup();
    renderMenu({ store });

    await openMenu(clicker);
    await clicker.click(screen.getByTestId('language-toggle'));

    await waitFor(() => expect(languageMock.setLanguage).toHaveBeenCalledWith('ru'));
    expect(apiMocks.updatePreferencesInitiate).toHaveBeenCalledWith({ language: 'ru' });
    expect(dispatch).toHaveBeenCalledWith(userSet(updated));
    expect(store.getState().auth.user).toEqual(updated);
  });

  it('falls back to local language switch when the language PATCH fails', async () => {
    apiMocks.updatePreferencesInitiate.mockReturnValue(
      thunkOf(() => Promise.reject(new Error('preferences unavailable')))
    );
    const { store } = renderMenu();
    const clicker = userEvent.setup();

    await openMenu(clicker);
    await clicker.click(screen.getByTestId('language-toggle'));

    await waitFor(() => expect(languageMock.setLanguage).toHaveBeenCalledWith('ru'));
    expect(apiMocks.updatePreferencesInitiate).toHaveBeenCalledWith({ language: 'ru' });
    expect(store.getState().auth.user).toEqual(USER);
  });
});

describe('UserAvatarMenu: logout', () => {
  it('logs out, dispatches signedOut and clears the in-memory access token', async () => {
    authToken.setAccessToken('access-token');
    const { store } = renderMenu();
    const clicker = userEvent.setup();

    await openMenu(clicker);
    await clicker.click(screen.getByTestId('logout-button'));

    await waitFor(() => expect(store.getState().auth.user).toBeNull());
    expect(apiMocks.logoutInitiate).toHaveBeenCalledTimes(1);
    expect(authToken.getAccessToken()).toBeNull();
  });

  it('clears local auth state and token even when logout rejects', async () => {
    authToken.setAccessToken('access-token');
    apiMocks.logoutInitiate.mockReturnValue(
      thunkOf(() => Promise.reject(new Error('logout failed')))
    );
    const { store } = renderMenu();
    const clicker = userEvent.setup();

    await openMenu(clicker);
    await clicker.click(screen.getByTestId('logout-button'));

    await waitFor(() => expect(store.getState().auth.user).toBeNull());
    expect(apiMocks.logoutInitiate).toHaveBeenCalledTimes(1);
    expect(authToken.getAccessToken()).toBeNull();
  });
});

describe('UserAvatarMenu: admin link', () => {
  it('shows the admin link for an admin role', async () => {
    const clicker = userEvent.setup();
    renderMenu({ user: { ...USER, role: 'admin' } });

    await openMenu(clicker);

    expect(screen.getByTestId('admin-panel-link')).toHaveAttribute('href', '/admin');
  });

  it('shows the admin link when isAdmin prop is true', async () => {
    const clicker = userEvent.setup();
    renderMenu({ isAdmin: true });

    await openMenu(clicker);

    expect(screen.getByTestId('admin-panel-link')).toBeInTheDocument();
  });

  it('hides the admin link for a non-admin user', async () => {
    const clicker = userEvent.setup();
    renderMenu();

    await openMenu(clicker);

    expect(screen.queryByTestId('admin-panel-link')).not.toBeInTheDocument();
  });

  it('hides the admin link when isAdmin is explicitly false', async () => {
    const clicker = userEvent.setup();
    renderMenu({ user: { ...USER, role: 'admin' }, isAdmin: false });

    await openMenu(clicker);

    expect(screen.queryByTestId('admin-panel-link')).not.toBeInTheDocument();
  });
});

describe('UserAvatarMenu: resume link from getPublicSiteSettings', () => {
  it.each([
    {
      label: 'present',
      state: { data: { resumeUrl: 'https://cdn.example/resume.pdf' }, status: 'fulfilled' },
      expected: 'https://cdn.example/resume.pdf',
    },
    {
      label: 'null resumeUrl',
      state: { data: { resumeUrl: null }, status: 'fulfilled' },
      expected: '/#contact',
    },
    {
      label: 'whitespace resumeUrl',
      state: { data: { resumeUrl: '   ' }, status: 'fulfilled' },
      expected: '/#contact',
    },
    {
      label: 'non-https resumeUrl',
      state: { data: { resumeUrl: 'http://cdn.example/resume.pdf' }, status: 'fulfilled' },
      expected: '/#contact',
    },
    {
      label: 'malicious resumeUrl',
      state: { data: { resumeUrl: ['javascript', 'alert(1)'].join(':') }, status: 'fulfilled' },
      expected: '/#contact',
    },
    {
      label: 'padded https resumeUrl',
      state: { data: { resumeUrl: '  https://cdn.example/resume.pdf  ' }, status: 'fulfilled' },
      expected: 'https://cdn.example/resume.pdf',
    },
    {
      label: 'null cache data',
      state: { data: null, status: 'fulfilled' },
      expected: '/#contact',
    },
    {
      label: 'undefined cache data',
      state: { data: undefined, status: 'pending' },
      expected: '/#contact',
    },
  ])(
    'uses the cached resumeUrl when $label and falls back to /#contact as needed',
    async ({ state, expected }) => {
      apiMocks.publicSiteSettingsQueryState = state;
      const clicker = userEvent.setup();
      renderMenu();

      await openMenu(clicker);
      await flushMacrotask();

      expect(screen.getByTestId('download-resume-link')).toHaveAttribute('href', expected);
      expect(apiMocks.getPublicSiteSettingsInitiate).toHaveBeenCalledTimes(1);
    }
  );

  it('falls back to /#contact when the public settings query is rejected', async () => {
    apiMocks.publicSiteSettingsQueryState = {
      data: undefined,
      status: 'rejected',
      error: { status: 500 },
    };
    const clicker = userEvent.setup();
    renderMenu();

    await openMenu(clicker);
    await flushMacrotask();

    expect(screen.getByTestId('download-resume-link')).toHaveAttribute('href', '/#contact');
  });

  it('updates the link live when the cached public settings change after a refetch', async () => {
    apiMocks.publicSiteSettingsQueryState = {
      data: { resumeUrl: 'https://cdn.example/old.pdf' },
      status: 'fulfilled',
    };
    const clicker = userEvent.setup();
    const { store } = renderMenu();

    await openMenu(clicker);
    expect(screen.getByTestId('download-resume-link')).toHaveAttribute(
      'href',
      'https://cdn.example/old.pdf'
    );

    act(() => {
      apiMocks.publicSiteSettingsQueryState = {
        data: { resumeUrl: 'https://cdn.example/new.pdf' },
        status: 'fulfilled',
      };
      // The cache update also changes the root state; the selector reads the
      // new mock cache snapshot when react-redux re-evaluates on that update.
      store.dispatch(userSet({ ...USER }));
    });

    await waitFor(() =>
      expect(screen.getByTestId('download-resume-link')).toHaveAttribute(
        'href',
        'https://cdn.example/new.pdf'
      )
    );
  });

  it('does not initiate the public settings query without a user', () => {
    apiMocks.publicSiteSettingsQueryState = {
      data: { resumeUrl: 'https://cdn.example/resume.pdf' },
      status: 'fulfilled',
    };
    const { container } = renderMenu({ user: null });

    expect(container).toBeEmptyDOMElement();
    expect(apiMocks.getPublicSiteSettingsInitiate).not.toHaveBeenCalled();
  });

  it('aborts and unsubscribes the public settings query on unmount', () => {
    const abort = vi.fn();
    const unsubscribe = vi.fn();
    apiMocks.getPublicSiteSettingsInitiate.mockReturnValue(() => ({
      unwrap: () => new Promise(() => {}),
      abort,
      unsubscribe,
    }));
    const { unmount } = renderMenu();

    expect(apiMocks.getPublicSiteSettingsInitiate).toHaveBeenCalledTimes(1);
    unmount();
    expect(abort).toHaveBeenCalledTimes(1);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
