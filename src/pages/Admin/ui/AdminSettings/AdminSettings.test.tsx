// ============================================
// AdminSettings — page-level real-store tests (E6 site settings)
// ============================================
//
// The page dispatches the REAL `apiSlice` endpoints through the REAL
// storeReducers + apiSlice middleware, so these tests pin the E6 wire
// contract: `GET /site/settings` prefills the form, `PUT /site/settings`
// carries the strict `{ resumeUrl: string | null }` body, and invalid URLs
// never reach the network. `fetch` is stubbed with request-capturing mocks
// (same helper shape as AdminContactMessagesPage.test.tsx).

import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiSlice, authToken } from '@/shared/api';
import { storeReducers } from '@/storeReducers';
import { AdminSettings } from './AdminSettings';

// Identity i18n: t(key) => key — assertions prove the i18n KEY rendered.
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    language: 'en',
    setLanguage: vi.fn(),
    t: (key: string) => key,
  }),
}));

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

const captureFetch = (handler: (request: Request) => Response | Promise<Response>) => {
  const requests: Request[] = [];
  const bodies: string[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const request = input as Request;
    requests.push(request);
    bodies.push(request.body ? await request.clone().text() : '');
    return handler(request);
  });
  return { fetchMock, requests, bodies };
};

const putIndexes = (requests: Request[]) =>
  requests.reduce<number[]>(
    (indexes, request, index) => (request.method === 'PUT' ? [...indexes, index] : indexes),
    []
  );

const deferred = <T,>() => {
  let settle: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, resolve: (value: T) => settle?.(value) };
};

const createTestStore = () =>
  configureStore({
    reducer: storeReducers,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
  });

const renderPage = () => {
  const store = createTestStore();
  const result = render(
    <Provider store={store}>
      <AdminSettings />
    </Provider>
  );
  return { ...result, store };
};

const resumeInput = () => screen.getByLabelText('adminSettingsResumeLabel');
const submitButton = () => screen.getByRole('button', { name: 'adminSettingsSave' });

const originalFetch = global.fetch;

beforeEach(() => {
  authToken.clear();
});

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('AdminSettings (E6 site settings)', () => {
  it('shows a loading state and then prefills the resume URL from GET /site/settings', async () => {
    const gate = deferred<Response>();
    const { fetchMock, requests } = captureFetch(() => gate.promise);
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();

    expect(screen.getByTestId('admin-settings-loading')).toHaveTextContent('adminSettingsLoading');
    expect(resumeInput()).toBeDisabled();
    expect(submitButton()).toBeDisabled();

    await act(async () => {
      gate.resolve(jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' }));
      await gate.promise;
    });

    await waitFor(() =>
      expect(screen.queryByTestId('admin-settings-loading')).not.toBeInTheDocument()
    );
    expect(resumeInput()).toBeEnabled();
    expect(resumeInput()).toHaveValue('https://cdn.example/resume.pdf');
    expect(submitButton()).toBeEnabled();
    const url = new URL((requests[0] as Request).url);
    expect(url.pathname).toBe('/site/settings');
    expect((requests[0] as Request).method).toBe('GET');
  });

  it('trims a valid https URL, PUTs the strict body and updates the input from the response', async () => {
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      if (request.method === 'PUT') {
        return jsonResponse({ resumeUrl: 'https://cdn.example/canonical.pdf' });
      }
      return jsonResponse({ resumeUrl: null });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await waitFor(() => expect(resumeInput()).toBeEnabled());

    fireEvent.change(resumeInput(), {
      target: { value: '  https://cdn.example/resume.pdf  ' },
    });
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('admin-settings-saved')).toHaveTextContent(
      'adminSettingsSaved'
    );
    expect(screen.getByTestId('admin-settings-saved')).toHaveAttribute('role', 'status');
    expect(resumeInput()).toHaveValue('https://cdn.example/canonical.pdf');

    const [putIndex] = putIndexes(requests);
    expect(putIndex).toBeGreaterThanOrEqual(0);
    expect(new URL((requests[putIndex as number] as Request).url).pathname).toBe('/site/settings');
    expect(JSON.parse(bodies[putIndex as number] as string)).toEqual({
      resumeUrl: 'https://cdn.example/resume.pdf',
    });
    expect(
      requests.filter(
        (request) => request.method === 'GET' && new URL(request.url).pathname === '/site/settings'
      )
    ).toHaveLength(1);
  });

  it('clears the input when the PUT response explicitly returns { resumeUrl: null }', async () => {
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      if (request.method === 'PUT') {
        return jsonResponse({ resumeUrl: null });
      }
      return jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await waitFor(() => expect(resumeInput()).toBeEnabled());

    fireEvent.change(resumeInput(), {
      target: { value: 'https://cdn.example/submitted.pdf' },
    });
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('admin-settings-saved')).toHaveTextContent(
      'adminSettingsSaved'
    );
    expect(resumeInput()).toHaveValue('');

    const [putIndex] = putIndexes(requests);
    expect(putIndex).toBeGreaterThanOrEqual(0);
    expect(JSON.parse(bodies[putIndex as number] as string)).toEqual({
      resumeUrl: 'https://cdn.example/submitted.pdf',
    });
  });

  it('PUTs null when the input is empty or whitespace', async () => {
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      if (request.method === 'PUT') {
        return jsonResponse({ resumeUrl: null });
      }
      return jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await waitFor(() => expect(resumeInput()).toBeEnabled());

    fireEvent.change(resumeInput(), { target: { value: '   ' } });
    fireEvent.click(submitButton());

    expect(await screen.findByTestId('admin-settings-saved')).toBeInTheDocument();
    expect(resumeInput()).toHaveValue('');

    const [putIndex] = putIndexes(requests);
    expect(putIndex).toBeGreaterThanOrEqual(0);
    expect(JSON.parse(bodies[putIndex as number] as string)).toEqual({ resumeUrl: null });
  });

  it.each([
    'http://example.com/resume.pdf',
    'not a url',
    '/resume.pdf',
    'https:example.com',
    ['javascript', 'alert(1)'].join(':'),
  ])('rejects the invalid resume URL %j without sending a PUT', async (value) => {
    const { fetchMock, requests } = captureFetch(() => jsonResponse({ resumeUrl: null }));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await waitFor(() => expect(resumeInput()).toBeEnabled());

    fireEvent.change(resumeInput(), { target: { value } });
    fireEvent.click(submitButton());

    expect(await screen.findByText('adminSettingsResumeInvalid')).toBeInTheDocument();
    expect(screen.queryByTestId('admin-settings-saved')).not.toBeInTheDocument();
    expect(putIndexes(requests)).toHaveLength(0);
  });

  it('shows the load error and lets retry reload the settings', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let attempts = 0;
    const { fetchMock } = captureFetch(() => {
      attempts += 1;
      if (attempts === 1) return jsonResponse({ title: 'Boom' }, 500);
      return jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();

    const alert = await screen.findByTestId('admin-settings-load-error');
    expect(alert).toHaveTextContent('adminSettingsLoadError');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(resumeInput()).toBeDisabled();
    expect(submitButton()).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'adminSettingsRetry' }));

    await waitFor(() =>
      expect(screen.queryByTestId('admin-settings-load-error')).not.toBeInTheDocument()
    );
    await waitFor(() => expect(resumeInput()).toHaveValue('https://cdn.example/resume.pdf'));
    expect(resumeInput()).toBeEnabled();
    errorSpy.mockRestore();
  });

  it('retry clears the load error and shows loading until the reload resolves', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const retryGate = deferred<Response>();
    let attempts = 0;
    const { fetchMock } = captureFetch(() => {
      attempts += 1;
      if (attempts === 1) return jsonResponse({ title: 'Boom' }, 500);
      return retryGate.promise;
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByTestId('admin-settings-load-error');

    fireEvent.click(screen.getByRole('button', { name: 'adminSettingsRetry' }));

    await waitFor(() =>
      expect(screen.queryByTestId('admin-settings-load-error')).not.toBeInTheDocument()
    );
    expect(screen.getByTestId('admin-settings-loading')).toHaveTextContent('adminSettingsLoading');

    await act(async () => {
      retryGate.resolve(jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' }));
      await retryGate.promise;
    });
    await waitFor(() => expect(resumeInput()).toHaveValue('https://cdn.example/resume.pdf'));
    errorSpy.mockRestore();
  });

  it('clears save and field messages when the input changes', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let putAttempt = 0;
    const { fetchMock } = captureFetch((request) => {
      if (request.method === 'PUT') {
        putAttempt += 1;
        if (putAttempt === 1) return jsonResponse({ title: 'Boom' }, 500);
        return jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' });
      }
      return jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await waitFor(() => expect(resumeInput()).toBeEnabled());

    fireEvent.change(resumeInput(), { target: { value: 'https://cdn.example/other.pdf' } });
    fireEvent.click(submitButton());
    expect(await screen.findByTestId('admin-settings-save-error')).toBeInTheDocument();

    fireEvent.change(resumeInput(), { target: { value: 'https://cdn.example/other2.pdf' } });
    expect(screen.queryByTestId('admin-settings-save-error')).not.toBeInTheDocument();

    fireEvent.click(submitButton());
    expect(await screen.findByTestId('admin-settings-saved')).toBeInTheDocument();

    fireEvent.change(resumeInput(), { target: { value: 'https://cdn.example/other3.pdf' } });
    expect(screen.queryByTestId('admin-settings-saved')).not.toBeInTheDocument();

    fireEvent.change(resumeInput(), { target: { value: 'https:example.com' } });
    fireEvent.click(submitButton());
    expect(await screen.findByText('adminSettingsResumeInvalid')).toBeInTheDocument();

    fireEvent.change(resumeInput(), { target: { value: 'https://cdn.example/other4.pdf' } });
    expect(screen.queryByText('adminSettingsResumeInvalid')).not.toBeInTheDocument();
    expect(putAttempt).toBe(2);
    errorSpy.mockRestore();
  });

  it('does not update state after unmounting while the initial GET is pending', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gate = deferred<Response>();
    const { fetchMock } = captureFetch(() => gate.promise);
    global.fetch = fetchMock as unknown as typeof fetch;

    const { unmount } = renderPage();
    unmount();

    await act(async () => {
      gate.resolve(jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' }));
      await gate.promise;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('does not update state after unmounting while the PUT is pending', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gate = deferred<Response>();
    const { fetchMock, requests } = captureFetch((request) => {
      if (request.method === 'PUT') return gate.promise;
      return jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const { unmount } = renderPage();
    await waitFor(() => expect(resumeInput()).toBeEnabled());

    fireEvent.change(resumeInput(), { target: { value: 'https://cdn.example/updated.pdf' } });
    fireEvent.click(submitButton());
    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));

    unmount();

    await act(async () => {
      gate.resolve(jsonResponse({ resumeUrl: 'https://cdn.example/updated.pdf' }));
      await gate.promise;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('shows the save error on PUT failure and keeps the input editable and unchanged', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { fetchMock } = captureFetch((request) => {
      if (request.method === 'PUT') return jsonResponse({ title: 'Boom' }, 500);
      return jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await waitFor(() => expect(resumeInput()).toHaveValue('https://cdn.example/resume.pdf'));

    fireEvent.change(resumeInput(), {
      target: { value: 'https://cdn.example/updated.pdf' },
    });
    fireEvent.click(submitButton());

    const alert = await screen.findByTestId('admin-settings-save-error');
    expect(alert).toHaveTextContent('adminSettingsSaveError');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(screen.queryByTestId('admin-settings-saved')).not.toBeInTheDocument();
    expect(resumeInput()).toBeEnabled();
    expect(resumeInput()).toHaveValue('https://cdn.example/updated.pdf');
    errorSpy.mockRestore();
  });
});
