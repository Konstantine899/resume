// ============================================
// AdminContactMessagesPage — page-level real-store tests (E4 contact messages)
// ============================================
//
// The page dispatches the REAL `apiSlice` endpoints through the REAL
// storeReducers, so the tests pin the E4 wire contract: the inbox GET
// (/contact/messages) returns an `{ items, total }` envelope, the filter
// travels as `?status=`, and the status PATCH hits /contact/messages/:id.
// `fetch` is stubbed with request-capturing mocks (same helper shape as
// apiSlice.test.ts); no endpoint mocking is involved.

import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiSlice, authToken, type ContactMessageAdminDto } from '@/shared/api';
import { storeReducers } from '@/storeReducers';
import { AdminContactMessagesPage } from './AdminContactMessagesPage';

const MESSAGES: ContactMessageAdminDto[] = [
  {
    id: 'm1',
    email: 'first@example.com',
    subject: 'First',
    body: 'hello one',
    status: 'NEW',
    createdAt: '2026-10-28T10:00:00.000Z',
  },
  {
    id: 'm2',
    email: 'second@example.com',
    subject: 'Second',
    body: 'hello two',
    status: 'READ',
    createdAt: '2026-10-28T11:00:00.000Z',
  },
];

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

/**
 * fetchBaseQuery builds a `Request` and calls `fetch(request)`; capture the
 * request objects so assertions can read the URL/method of every call.
 */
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

const lastRequest = (requests: Request[]): Request => requests[requests.length - 1] as Request;

const rowOf = (email: string): HTMLElement => screen.getByText(email).closest('tr') as HTMLElement;

/**
 * A manually settled promise, used to hold a request open while the test drives
 * the UI (e.g. changing the filter while a PATCH is still in flight). The
 * `resolve` wrapper keeps the non-null assertion out of the test bodies.
 */
const deferred = <T,>() => {
  let settle: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return {
    promise,
    resolve: (value: T) => settle?.(value),
  };
};

const patchRequests = (requests: Request[]) =>
  requests.filter((request) => request.method === 'PATCH');

/**
 * The page dispatches `endpoint.initiate()` itself, so the store must carry
 * the REAL `apiSlice.middleware` (the shared renderAdminPage harness omits it
 * because its other suites mock `initiate` entirely).
 */
const createTestStore = () =>
  configureStore({
    reducer: storeReducers,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
  });

const renderPage = () => {
  const store = createTestStore();
  render(
    <Provider store={store}>
      <AdminContactMessagesPage />
    </Provider>
  );
  return store;
};

const originalFetch = global.fetch;

beforeEach(() => {
  authToken.clear();
});

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('AdminContactMessagesPage (E4 contact messages)', () => {
  it('renders the rows from the { items, total } envelope', async () => {
    const { fetchMock, requests } = captureFetch(() => jsonResponse({ items: MESSAGES, total: 2 }));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();

    expect(await screen.findByText('first@example.com')).toBeInTheDocument();
    expect(screen.getByText('second@example.com')).toBeInTheDocument();
    expect(screen.getByText('hello one')).toBeInTheDocument();
    expect(screen.getByText('hello two')).toBeInTheDocument();
    // Header row + one row per item.
    expect(screen.getAllByRole('row')).toHaveLength(MESSAGES.length + 1);
    const url = new URL((requests[0] as Request).url);
    expect(url.pathname).toBe('/contact/messages');
    expect(url.searchParams.has('status')).toBe(false);
    expect(url.searchParams.get('take')).toBe('50');
    expect(url.searchParams.has('skip')).toBe(false);
  });

  it('shows a loading state instead of the empty state while the inbox request is in flight', async () => {
    const gate = deferred<Response>();
    const { fetchMock } = captureFetch(() => gate.promise);
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();

    expect(await screen.findByTestId('contact-messages-loading')).toBeInTheDocument();
    expect(screen.getByTestId('contact-messages-loading')).toHaveTextContent('Loading…');
    expect(screen.queryByText('No contact messages.')).not.toBeInTheDocument();

    await act(async () => {
      gate.resolve(jsonResponse({ items: MESSAGES, total: MESSAGES.length }));
      await gate.promise;
    });

    await waitFor(() =>
      expect(screen.queryByTestId('contact-messages-loading')).not.toBeInTheDocument()
    );
    expect(screen.getByText('first@example.com')).toBeInTheDocument();
    expect(screen.getByText('second@example.com')).toBeInTheDocument();
  });

  it('refetches on a filter change with the selected status', async () => {
    const { fetchMock, requests } = captureFetch((request) => {
      const status = new URL(request.url).searchParams.get('status');
      const items = status ? MESSAGES.filter((item) => item.status === status) : MESSAGES;
      return jsonResponse({ items, total: items.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('second@example.com');

    fireEvent.click(screen.getByTestId('filter-new'));

    await waitFor(() => {
      const url = new URL(lastRequest(requests).url);
      expect(url.pathname).toBe('/contact/messages');
      expect(url.searchParams.get('status')).toBe('NEW');
    });
    // The filtered response replaces the rows (only NEW messages remain).
    await waitFor(() => expect(screen.queryByText('second@example.com')).not.toBeInTheDocument());
    expect(screen.getByText('first@example.com')).toBeInTheDocument();
  });

  it('PATCHes the status and updates the row in place', async () => {
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'PATCH' && path === '/contact/messages/m1') {
        return jsonResponse({ ...MESSAGES[0], status: 'READ' });
      }
      return jsonResponse({ items: MESSAGES, total: MESSAGES.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('first@example.com');
    const row = rowOf('first@example.com');
    expect(within(row).getByText('NEW')).toBeInTheDocument();

    fireEvent.click(within(row).getByRole('button', { name: 'Mark read' }));

    await waitFor(() =>
      expect(within(rowOf('first@example.com')).getByText('READ')).toBeInTheDocument()
    );
    const patchIndex = requests.findIndex((request) => request.method === 'PATCH');
    expect(patchIndex).toBeGreaterThanOrEqual(0);
    expect(new URL((requests[patchIndex] as Request).url).pathname).toBe('/contact/messages/m1');
    expect(JSON.parse(bodies[patchIndex] as string)).toEqual({ status: 'READ' });
  });

  it('blocks every row action while a status PATCH is in flight', async () => {
    const base = MESSAGES[0] as ContactMessageAdminDto;
    const rows: ContactMessageAdminDto[] = [
      { ...base, id: 'n1', email: 'one@example.com', status: 'NEW' },
      { ...base, id: 'n2', email: 'two@example.com', status: 'NEW' },
    ];
    const gate = deferred<Response>();
    const { fetchMock, requests } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'PATCH' && path === '/contact/messages/n1') {
        return gate.promise;
      }
      return jsonResponse({ items: rows, total: rows.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('one@example.com');

    const otherRow = rowOf('two@example.com');
    expect(within(otherRow).getByRole('button', { name: 'Mark read' })).toBeEnabled();

    fireEvent.click(within(rowOf('one@example.com')).getByRole('button', { name: 'Mark read' }));

    // The first PATCH is in flight: every row action is blocked, not only the clicked row.
    await waitFor(() =>
      expect(within(otherRow).getByRole('button', { name: 'Mark read' })).toBeDisabled()
    );
    fireEvent.click(within(otherRow).getByRole('button', { name: 'Mark read' }));
    expect(patchRequests(requests)).toHaveLength(1);
    expect(
      within(rowOf('one@example.com')).getByRole('button', { name: 'Mark read' })
    ).toBeDisabled();

    await act(async () => {
      gate.resolve(jsonResponse({ ...rows[0], status: 'READ' }));
      await gate.promise;
    });

    await waitFor(() =>
      expect(
        within(rowOf('two@example.com')).getByRole('button', { name: 'Mark read' })
      ).toBeEnabled()
    );
    expect(patchRequests(requests)).toHaveLength(1);
    expect(within(rowOf('one@example.com')).getByText('READ')).toBeInTheDocument();
  });

  it('gates actions by backend transitions for NEW, READ and REPLIED rows', async () => {
    const base = MESSAGES[0] as ContactMessageAdminDto;
    const rows: ContactMessageAdminDto[] = [
      { ...base, id: 'n1', email: 'new@example.com', status: 'NEW' },
      { ...base, id: 'r1', email: 'read@example.com', status: 'READ' },
      { ...base, id: 'p1', email: 'replied@example.com', status: 'REPLIED' },
    ];
    const { fetchMock } = captureFetch(() => jsonResponse({ items: rows, total: rows.length }));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('new@example.com');

    const newRow = rowOf('new@example.com');
    expect(within(newRow).getByRole('button', { name: 'Mark read' })).toBeEnabled();
    expect(within(newRow).getByRole('button', { name: 'Mark replied' })).toBeDisabled();

    const readRow = rowOf('read@example.com');
    expect(within(readRow).getByRole('button', { name: 'Mark read' })).toBeDisabled();
    expect(within(readRow).getByRole('button', { name: 'Mark replied' })).toBeEnabled();

    const repliedRow = rowOf('replied@example.com');
    expect(within(repliedRow).getByRole('button', { name: 'Mark read' })).toBeDisabled();
    expect(within(repliedRow).getByRole('button', { name: 'Mark replied' })).toBeDisabled();
  });

  it('sends {status:"REPLIED"} when marking a READ row replied', async () => {
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'PATCH' && path === '/contact/messages/m2') {
        return jsonResponse({ ...MESSAGES[1], status: 'REPLIED' });
      }
      return jsonResponse({ items: MESSAGES, total: MESSAGES.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('second@example.com');
    const row = rowOf('second@example.com');

    fireEvent.click(within(row).getByRole('button', { name: 'Mark replied' }));

    await waitFor(() =>
      expect(within(rowOf('second@example.com')).getByText('REPLIED')).toBeInTheDocument()
    );
    const patchIndex = requests.findIndex((request) => request.method === 'PATCH');
    expect(patchIndex).toBeGreaterThanOrEqual(0);
    expect(new URL((requests[patchIndex] as Request).url).pathname).toBe('/contact/messages/m2');
    expect(JSON.parse(bodies[patchIndex] as string)).toEqual({ status: 'REPLIED' });
  });

  it('removes a row that no longer matches the active filter after PATCH', async () => {
    const { fetchMock, requests } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'PATCH' && path === '/contact/messages/m1') {
        return jsonResponse({ ...MESSAGES[0], status: 'READ' });
      }
      const status = new URL(request.url).searchParams.get('status');
      const items = status ? MESSAGES.filter((item) => item.status === status) : MESSAGES;
      return jsonResponse({ items, total: items.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('second@example.com');

    fireEvent.click(screen.getByTestId('filter-new'));
    await waitFor(() => expect(screen.queryByText('second@example.com')).not.toBeInTheDocument());
    expect(screen.getByText('first@example.com')).toBeInTheDocument();

    const row = rowOf('first@example.com');
    fireEvent.click(within(row).getByRole('button', { name: 'Mark read' }));

    await waitFor(() => expect(screen.queryByText('first@example.com')).not.toBeInTheDocument());
    expect(screen.getByText('No contact messages.')).toBeInTheDocument();
    const patch = requests.find((request) => request.method === 'PATCH');
    expect(patch).toBeDefined();
    expect(new URL((patch as Request).url).pathname).toBe('/contact/messages/m1');
  });

  it('keeps the row when the filter changes while its PATCH is in flight', async () => {
    const gate = deferred<Response>();
    const { fetchMock, requests } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'PATCH' && path === '/contact/messages/m1') {
        return gate.promise;
      }
      const status = new URL(request.url).searchParams.get('status');
      const items = status ? MESSAGES.filter((item) => item.status === status) : MESSAGES;
      return jsonResponse({ items, total: items.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('second@example.com');

    fireEvent.click(screen.getByTestId('filter-new'));
    await waitFor(() => expect(screen.queryByText('second@example.com')).not.toBeInTheDocument());
    expect(screen.getByText('first@example.com')).toBeInTheDocument();

    // Start the PATCH under NEW, then switch to ALL before it resolves.
    fireEvent.click(within(rowOf('first@example.com')).getByRole('button', { name: 'Mark read' }));
    await waitFor(() => expect(patchRequests(requests)).toHaveLength(1));

    fireEvent.click(screen.getByTestId('filter-all'));
    await screen.findByText('second@example.com');
    expect(within(rowOf('first@example.com')).getByText('NEW')).toBeInTheDocument();

    await act(async () => {
      gate.resolve(jsonResponse({ ...MESSAGES[0], status: 'READ' }));
      await gate.promise;
    });

    // The resolved PATCH must be applied against ALL (the current filter), not the
    // stale NEW filter captured when the request started: the row stays in the list
    // with its updated status instead of being filtered out.
    await waitFor(() =>
      expect(within(rowOf('first@example.com')).getByText('READ')).toBeInTheDocument()
    );
    expect(screen.getByText('second@example.com')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(MESSAGES.length + 1);
  });

  it('shows an error when the status PATCH fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { fetchMock } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'PATCH' && path === '/contact/messages/m1') {
        return jsonResponse({ title: 'Boom' }, 500);
      }
      return jsonResponse({ items: MESSAGES, total: MESSAGES.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('first@example.com');
    const row = rowOf('first@example.com');

    fireEvent.click(within(row).getByRole('button', { name: 'Mark read' }));

    expect(await screen.findByText('Failed to update message status')).toBeInTheDocument();
    errorSpy.mockRestore();
  });

  it('refetches ALL after a PATCH invalidates the cached inbox page', async () => {
    let serverRows: ContactMessageAdminDto[] = MESSAGES.map((item) => ({ ...item }));
    const { fetchMock, requests } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'PATCH' && path === '/contact/messages/m1') {
        serverRows = serverRows.map((item) =>
          item.id === 'm1' ? { ...item, status: 'READ' } : item
        );
        return jsonResponse(serverRows.find((item) => item.id === 'm1'));
      }
      const status = new URL(request.url).searchParams.get('status');
      const items = status ? serverRows.filter((item) => item.status === status) : serverRows;
      return jsonResponse({ items, total: items.length });
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    await screen.findByText('second@example.com');

    fireEvent.click(screen.getByTestId('filter-new'));
    await waitFor(() => expect(screen.queryByText('second@example.com')).not.toBeInTheDocument());
    const row = rowOf('first@example.com');
    expect(within(row).getByText('NEW')).toBeInTheDocument();

    fireEvent.click(within(row).getByRole('button', { name: 'Mark read' }));
    await waitFor(() => expect(screen.queryByText('first@example.com')).not.toBeInTheDocument());

    const allRequests = () =>
      requests.filter(
        (request) => request.method === 'GET' && !new URL(request.url).searchParams.has('status')
      );
    const allBefore = allRequests().length;

    fireEvent.click(screen.getByTestId('filter-all'));

    await waitFor(() => expect(allRequests().length).toBeGreaterThan(allBefore));
    const allUrl = new URL((allRequests()[allRequests().length - 1] as Request).url);
    expect(allUrl.searchParams.get('take')).toBe('50');
    await screen.findByText('second@example.com');
    expect(within(rowOf('first@example.com')).getByText('READ')).toBeInTheDocument();
  });

  it('shows the load error state when the inbox request fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { fetchMock } = captureFetch(() => jsonResponse({ title: 'Boom' }, 500));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();

    expect(await screen.findByText('Failed to load contact messages')).toBeInTheDocument();
    expect(screen.queryByRole('row')).not.toBeInTheDocument();
    errorSpy.mockRestore();
  });
});
