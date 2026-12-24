import { configureStore } from '@reduxjs/toolkit';
import { vi } from 'vitest';
import { storeReducers } from '@/storeReducers';
import { apiSlice, baseQueryWithReauth, PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from './apiSlice';
import * as authToken from './authToken';

const makeStore = () =>
  configureStore({
    reducer: storeReducers,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
    enhancers: (getDefaultEnhancers) => getDefaultEnhancers({ autoBatch: { type: 'tick' } }),
  });

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('apiSlice (fetch-based)', () => {
  beforeEach(() => {
    authToken.clear();
    vi.restoreAllMocks();
  });

  it('exposes the auth endpoints', () => {
    expect(apiSlice.endpoints.login).toBeDefined();
    expect(apiSlice.endpoints.refresh).toBeDefined();
    expect(apiSlice.endpoints.logout).toBeDefined();
    expect(apiSlice.endpoints.me).toBeDefined();
  });

  it('exposes public content queries and admin mutation endpoints', () => {
    const endpoints = apiSlice.endpoints as Record<string, unknown>;
    for (const name of [
      'getPublicAbout',
      'getProjects',
      'getSkills',
      'getJobs',
      'getTechnologies',
      'getContactContent',
      'getPublicSiteSettings',
      'updateContactContent',
      'createProject',
      'updateProject',
      'deleteProject',
      'upsertSkillCategory',
      'deleteSkillCategory',
      'createJob',
      'updateJob',
      'deleteJob',
      'upsertTechnology',
      'deleteTechnology',
      'importContent',
    ]) {
      expect(endpoints[name]).toBeDefined();
    }
  });

  it('exposes subscription options limited to public focus/reconnect refetch', () => {
    expect(PUBLIC_QUERY_SUBSCRIPTION_OPTIONS).toEqual({
      refetchOnFocus: true,
      refetchOnReconnect: true,
    });
  });

  it('uses the conventional reducerPath', () => {
    expect(apiSlice.reducerPath).toBe('api');
  });

  it('is registered in the root store reducer map', () => {
    expect(storeReducers).toHaveProperty('api');
  });

  it('login stores the access token in memory', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ accessToken: 'abc', tokenType: 'Bearer', expiresIn: 900 })
      ) as unknown as typeof fetch;

    const store = makeStore();
    const result = await store
      .dispatch(apiSlice.endpoints.login.initiate({ email: 'a@b.c', password: 'secret' }))
      .unwrap();

    expect(result.accessToken).toBe('abc');
    expect(authToken.getAccessToken()).toBe('abc');
  });

  it('me unwraps to the user payload', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ id: '1', email: 'a@b.c', role: 'admin' })
      ) as unknown as typeof fetch;

    const store = makeStore();
    const result = await store.dispatch(apiSlice.endpoints.me.initiate()).unwrap();

    expect(result).toEqual({ id: '1', email: 'a@b.c', role: 'admin' });
  });

  it('retries a 401 request after a successful refresh', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(
        jsonResponse({ accessToken: 'new-token', tokenType: 'Bearer', expiresIn: 900 })
      )
      .mockResolvedValueOnce(jsonResponse({ id: '1', email: 'a@b.c', role: 'admin' }));
    global.fetch = fetchMock as unknown as typeof fetch;

    const store = makeStore();
    const result = await store.dispatch(apiSlice.endpoints.me.initiate()).unwrap();

    expect(result).toEqual({ id: '1', email: 'a@b.c', role: 'admin' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(authToken.getAccessToken()).toBe('new-token');
  });

  it('logout wipes the in-memory access token', async () => {
    authToken.setAccessToken('token');
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 })) as unknown as typeof fetch;

    const store = makeStore();
    await store.dispatch(apiSlice.endpoints.logout.initiate()).unwrap();

    expect(authToken.getAccessToken()).toBeNull();
  });

  it('getAboutContent GETs /about with the server updatedAt', async () => {
    const about = {
      fullName: 'Konstantine',
      descriptions: [],
      stats: {},
      ctaLabel: null,
      updatedAt: '2026-10-28T10:00:00.000Z',
    };
    const { fetchMock, requests } = captureFetch(() => jsonResponse(about));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store.dispatch(apiSlice.endpoints.getAboutContent.initiate()).unwrap();

    const request = requests[0] as Request;
    expect(new URL(request.url).pathname).toBe('/about');
    expect(request.method).toBe('GET');
    expect(result).toEqual(about);
  });

  it('updateAboutContent PUTs a flat body with expectedUpdatedAt and returns updatedAt', async () => {
    const updated = {
      fullName: 'Konstantine',
      descriptions: [{ en: 'Hi', ru: 'Привет' }],
      stats: {},
      ctaLabel: null,
      stack: ['react'],
      updatedAt: '2026-10-28T10:01:00.000Z',
    };
    const input = {
      fullName: 'Konstantine',
      descriptions: [{ en: 'Hi', ru: 'Привет' }],
      stats: {},
      ctaLabel: null,
      stack: ['react'],
      expectedUpdatedAt: '2026-10-28T10:00:00.000Z',
    };
    const { fetchMock, requests, bodies } = captureFetch(() => jsonResponse(updated));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store
      .dispatch(apiSlice.endpoints.updateAboutContent.initiate(input))
      .unwrap();

    const request = requests[0] as Request;
    expect(new URL(request.url).pathname).toBe('/about');
    expect(request.method).toBe('PUT');
    const body = JSON.parse(bodies[0] as string);
    expect(body).toEqual(input);
    expect(body).not.toHaveProperty('v');
    expect(body).not.toHaveProperty('content');
    expect(result.updatedAt).toBe('2026-10-28T10:01:00.000Z');
  });

  it('updateAboutContent invalidates AboutContent and refetches an active admin GET', async () => {
    const initial = {
      fullName: 'Konstantine',
      descriptions: [],
      stats: {},
      ctaLabel: null,
      updatedAt: '2026-10-28T10:00:00.000Z',
    };
    const updated = { ...initial, updatedAt: '2026-10-28T10:01:00.000Z' };
    const { fetchMock, requests } = captureFetch((request) =>
      request.method === 'PUT' ? jsonResponse(updated) : jsonResponse(initial)
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const subscription = store.dispatch(apiSlice.endpoints.getAboutContent.initiate());
    await subscription;
    const getCount = () =>
      requests.filter(
        (request) => request.method === 'GET' && new URL(request.url).pathname === '/about'
      ).length;
    expect(getCount()).toBe(1);

    await store
      .dispatch(
        apiSlice.endpoints.updateAboutContent.initiate({
          fullName: 'Konstantine',
          descriptions: [],
          stats: {},
          ctaLabel: null,
          expectedUpdatedAt: '2026-10-28T10:00:00.000Z',
        })
      )
      .unwrap();
    await vi.waitFor(() => expect(getCount()).toBeGreaterThanOrEqual(2));
    subscription.unsubscribe();
  });

  it('updateAboutContent rejects on error without side effects', async () => {
    global.fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ title: 'Conflict' }, 409)) as unknown as typeof fetch;
    const store = makeStore();

    await expect(
      store
        .dispatch(
          apiSlice.endpoints.updateAboutContent.initiate({
            fullName: 'Konstantine',
            descriptions: [],
            stats: {},
            ctaLabel: null,
            expectedUpdatedAt: '2026-10-28T10:00:00.000Z',
          })
        )
        .unwrap()
    ).rejects.toMatchObject({ status: 409 });
  });
});

// ============================================
// Reauth wrapper — direct base-query calls
// ============================================
const makeBaseQueryApi = () => {
  const dispatch = vi.fn();
  return {
    dispatch,
    api: {
      dispatch,
      getState: () => ({}),
      signal: new AbortController().signal,
      abort: vi.fn(),
      extra: undefined,
      endpoint: 'test',
      type: 'query' as const,
      forced: false,
    },
  };
};

/**
 * fetchBaseQuery builds a `Request` and calls `fetch(request)` — so URL,
 * method and headers live on the request object, and the JSON body must be
 * cloned BEFORE the handler resolves. Each call gets a fresh Response
 * (a shared mockResolvedValue would be cloned-then-consumed internally).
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

describe('baseQueryWithReauth', () => {
  beforeEach(() => {
    authToken.clear();
    vi.restoreAllMocks();
  });

  it('passes a non-401 result through without refreshing', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ message: 'boom' }, 500));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { api, dispatch } = makeBaseQueryApi();

    const result = await baseQueryWithReauth('/about', api as never, {});

    expect(result.error).toMatchObject({ status: 500 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalledWith({ type: 'auth/signedOut' });
  });

  it('skips reauth for a URL that only ENDS WITH /auth/login', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 401 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { api, dispatch } = makeBaseQueryApi();

    const result = await baseQueryWithReauth(
      { url: 'http://example.test/auth/login', method: 'POST' },
      api as never,
      {}
    );

    expect(result.error).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('signs out when the refresh resolves without an access token', async () => {
    authToken.setAccessToken('stale');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({}));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { api, dispatch } = makeBaseQueryApi();
    const listener = vi.fn();
    window.addEventListener('unauthorized', listener);

    const result = await baseQueryWithReauth({ url: '/about' }, api as never, {});
    window.removeEventListener('unauthorized', listener);

    expect(result.error).toMatchObject({ status: 401 });
    expect(authToken.getAccessToken()).toBeNull();
    expect(dispatch).toHaveBeenCalledWith({ type: 'auth/signedOut' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not retry and emits unauthorized once when the refresh 401s', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    authToken.setAccessToken('stale');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(new Response('', { status: 401 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { api, dispatch } = makeBaseQueryApi();
    const listener = vi.fn();
    window.addEventListener('unauthorized', listener);

    const result = await baseQueryWithReauth({ url: '/about' }, api as never, {});
    window.removeEventListener('unauthorized', listener);
    errorSpy.mockRestore();

    expect(result.error).toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authToken.getAccessToken()).toBeNull();
    expect(dispatch).toHaveBeenCalledWith({ type: 'auth/signedOut' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ hadSession: true });
  });

  it('signs out when the refresh body parses to null', async () => {
    authToken.setAccessToken('stale');
    global.fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 401 }))
      .mockResolvedValueOnce(
        new Response('null', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      ) as unknown as typeof fetch;
    const { api, dispatch } = makeBaseQueryApi();

    const result = await baseQueryWithReauth({ url: '/about' }, api as never, {});

    expect(result.error).toMatchObject({ status: 401 });
    expect(authToken.getAccessToken()).toBeNull();
    expect(dispatch).toHaveBeenCalledWith({ type: 'auth/signedOut' });
  });

  it('treats a request without a url as an empty string', async () => {
    global.fetch = vi.fn().mockResolvedValue(jsonResponse({ ok: true })) as unknown as typeof fetch;
    const { api } = makeBaseQueryApi();

    const result = await baseQueryWithReauth(
      { url: undefined } as unknown as Parameters<typeof baseQueryWithReauth>[0],
      api as never,
      {}
    );

    expect(result).toBeDefined();
  });

  it('signs out when an explicit refresh URL 401s (endsWith branch)', async () => {
    authToken.setAccessToken('stale');
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response('', { status: 401 })) as unknown as typeof fetch;
    const { api, dispatch } = makeBaseQueryApi();
    const listener = vi.fn();
    window.addEventListener('unauthorized', listener);

    const result = await baseQueryWithReauth(
      { url: 'http://example.test/auth/refresh', method: 'POST' },
      api as never,
      {}
    );
    window.removeEventListener('unauthorized', listener);

    expect(result.error).toMatchObject({ status: 401 });
    expect(authToken.getAccessToken()).toBeNull();
    expect(dispatch).toHaveBeenCalledWith({ type: 'auth/signedOut' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ hadSession: true });
  });

  it('emits hadSession=false for an anonymous refresh 401', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    authToken.clear();
    global.fetch = vi
      .fn()
      .mockResolvedValue(new Response('', { status: 401 })) as unknown as typeof fetch;
    const { api, dispatch } = makeBaseQueryApi();
    const listener = vi.fn();
    window.addEventListener('unauthorized', listener);

    const result = await baseQueryWithReauth(
      { url: '/auth/refresh', method: 'POST' },
      api as never,
      {}
    );
    window.removeEventListener('unauthorized', listener);
    errorSpy.mockRestore();

    expect(result.error).toMatchObject({ status: 401 });
    expect(dispatch).toHaveBeenCalledWith({ type: 'auth/signedOut' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]?.[0] as CustomEvent).detail).toEqual({ hadSession: false });
  });

  it('dedupes concurrent refreshes into a single request', async () => {
    authToken.clear();
    let refreshCalls = 0;
    const { fetchMock } = captureFetch((request) => {
      if (request.url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        return jsonResponse({ accessToken: 'dedup' });
      }
      if (request.headers.get('authorization') === 'Bearer dedup') {
        return jsonResponse({ ok: true });
      }
      return new Response('', { status: 401 });
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const [me, settings] = await Promise.all([
      store.dispatch(apiSlice.endpoints.me.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getSiteSettings.initiate()).unwrap(),
    ]);

    expect(refreshCalls).toBe(1);
    expect(me).toEqual({ ok: true });
    expect(settings).toEqual({ ok: true });
  });
});

// ============================================
// Endpoint wiring (URLs, methods, payloads, side effects)
// ============================================
describe('apiSlice endpoint wiring', () => {
  beforeEach(() => {
    authToken.clear();
    vi.restoreAllMocks();
  });

  it('builds the contact inbox query string', async () => {
    const message = {
      id: 'm1',
      email: 'a@b.c',
      body: 'hi',
      status: 'NEW',
      createdAt: '2026-10-28T10:00:00.000Z',
    };
    const { fetchMock, requests } = captureFetch(() =>
      jsonResponse({ items: [message], total: 1 })
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store
      .dispatch(
        apiSlice.endpoints.getContactMessages.initiate({ status: 'NEW', skip: 5, take: 10 })
      )
      .unwrap();

    const parsed = new URL((requests[0] as Request).url);
    expect(parsed.pathname).toBe('/contact/messages');
    expect(parsed.searchParams.get('status')).toBe('NEW');
    expect(parsed.searchParams.get('skip')).toBe('5');
    expect(parsed.searchParams.get('take')).toBe('10');
    expect(result).toEqual({ items: [message], total: 1 });
    expect(result.items).toEqual([message]);
  });

  it('omits status=ALL and an empty query string', async () => {
    const { fetchMock, requests } = captureFetch(() => jsonResponse({ items: [], total: 0 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    await store
      .dispatch(apiSlice.endpoints.getContactMessages.initiate({ status: 'ALL' }))
      .unwrap();
    await store.dispatch(apiSlice.endpoints.getContactMessages.initiate(undefined)).unwrap();

    expect(new URL((requests[0] as Request).url).search).toBe('');
    expect(new URL((requests[1] as Request).url).search).toBe('');
  });

  it('PATCHes a contact message status', async () => {
    const message = {
      id: 'm1',
      email: 'a@b.c',
      body: 'hi',
      status: 'READ',
      createdAt: '2026-10-28T10:00:00.000Z',
    };
    const { fetchMock, requests, bodies } = captureFetch(() => jsonResponse(message));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store
      .dispatch(
        apiSlice.endpoints.updateContactMessageStatus.initiate({ id: 'm1', status: 'READ' })
      )
      .unwrap();

    const request = requests[0] as Request;
    expect(new URL(request.url).pathname).toBe('/contact/messages/m1');
    expect(request.method).toBe('PATCH');
    expect(JSON.parse(bodies[0] as string)).toEqual({ status: 'READ' });
    expect(result).toEqual(message);
  });

  it('GETs the public contact content from /public/contact', async () => {
    const document = {
      email: 'a@b.c',
      texts: { contactDescription: { en: 'Hi', ru: 'Привет' } },
      formTexts: {},
      socialLinks: { github: { name: 'GitHub', href: 'https://github.com/x' } },
    };
    const { fetchMock, requests } = captureFetch(() => jsonResponse(document));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store.dispatch(apiSlice.endpoints.getContactContent.initiate()).unwrap();

    const request = requests[0] as Request;
    expect(new URL(request.url).pathname).toBe('/public/contact');
    expect(request.method).toBe('GET');
    expect(result).toEqual(document);
  });

  it('PUTs the flat contact content body to /contact', async () => {
    const document = {
      email: 'a@b.c',
      texts: { contactDescription: { en: 'Hi', ru: 'Привет' } },
      formTexts: {},
      socialLinks: {},
    };
    const { fetchMock, requests, bodies } = captureFetch(() => jsonResponse(document));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    await store.dispatch(apiSlice.endpoints.updateContactContent.initiate(document)).unwrap();

    const request = requests[0] as Request;
    expect(new URL(request.url).pathname).toBe('/contact');
    expect(request.method).toBe('PUT');
    expect(JSON.parse(bodies[0] as string)).toEqual(document);
    expect(JSON.parse(bodies[0] as string)).not.toHaveProperty('v');
    expect(JSON.parse(bodies[0] as string)).not.toHaveProperty('content');
  });

  it('reads the About document and the site settings aliases', async () => {
    const about = { fullName: 'Konstantine' };
    const settings = { resumeUrl: null };
    const { fetchMock } = captureFetch((request) =>
      new URL(request.url).pathname === '/about' ? jsonResponse(about) : jsonResponse(settings)
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const [aboutResult, settingsResult] = await Promise.all([
      store.dispatch(apiSlice.endpoints.getAboutContent.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getSiteSettings.initiate()).unwrap(),
    ]);

    expect(aboutResult).toEqual(about);
    expect(settingsResult).toEqual(settings);
  });

  it('passes the stack field through the About DTO (contract v3, SPEC E-5)', async () => {
    const about = { fullName: 'Konstantine', stack: ['react', 'nodejs'] };
    const { fetchMock } = captureFetch(() => jsonResponse(about));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const doc = await store.dispatch(apiSlice.endpoints.getAboutContent.initiate()).unwrap();
    expect(doc.stack).toEqual(['react', 'nodejs']);
  });

  it('does not expose removed About side-effect endpoints', () => {
    const endpoints = apiSlice.endpoints as Record<string, unknown>;
    expect(endpoints.updateAboutPortrait).toBeUndefined();
    expect(endpoints.publishAboutUpdate).toBeUndefined();
    expect(endpoints.removeMedia).toBeUndefined();
  });

  it('publishes nothing after a successful About PUT (no contentSync side effect)', async () => {
    const dto = {
      fullName: 'Konstantine',
      descriptions: [],
      stats: {},
      ctaLabel: null,
      expectedUpdatedAt: '2026-10-28T10:00:00.000Z',
    };
    const updated = { ...dto, expectedUpdatedAt: undefined, updatedAt: '2026-10-28T10:00:01.000Z' };
    const { fetchMock, bodies } = captureFetch(() => jsonResponse(updated));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store
      .dispatch(apiSlice.endpoints.updateAboutContent.initiate(dto))
      .unwrap();

    expect(result.updatedAt).toBe('2026-10-28T10:00:01.000Z');
    expect(JSON.parse(bodies[0] as string)).toEqual(dto);
  });

  it('does not publish when the About PUT fails', async () => {
    const dto = {
      fullName: 'Konstantine',
      descriptions: [],
      stats: {},
      ctaLabel: null,
      expectedUpdatedAt: '2026-10-28T10:00:00.000Z',
    };
    const { fetchMock } = captureFetch(() => jsonResponse({ message: 'nope' }, 500));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    await expect(
      store.dispatch(apiSlice.endpoints.updateAboutContent.initiate(dto)).unwrap()
    ).rejects.toMatchObject({ status: 500 });
  });

  it('register and refresh store the access token from the response', async () => {
    const store = makeStore();
    global.fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ accessToken: 'register-token' })
      ) as unknown as typeof fetch;
    await store
      .dispatch(apiSlice.endpoints.register.initiate({ email: 'a@b.c', password: 'secret' }))
      .unwrap();
    expect(authToken.getAccessToken()).toBe('register-token');

    global.fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ accessToken: 'refresh-token' })) as unknown as typeof fetch;
    await store.dispatch(apiSlice.endpoints.refresh.initiate()).unwrap();
    expect(authToken.getAccessToken()).toBe('refresh-token');
  });

  it('logout wipes the token even when the request fails', async () => {
    authToken.setAccessToken('token');
    global.fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: 'nope' }, 500)) as unknown as typeof fetch;
    const store = makeStore();

    await expect(
      store.dispatch(apiSlice.endpoints.logout.initiate()).unwrap()
    ).rejects.toBeTruthy();
    expect(authToken.getAccessToken()).toBeNull();
  });

  it('PATCHes preferences through both aliases and POSTs contact messages', async () => {
    const user = { id: '1', email: 'a@b.c', role: 'admin' };
    const { fetchMock, requests, bodies } = captureFetch((request) =>
      new URL(request.url).pathname === '/public/contact/messages'
        ? jsonResponse({ id: 'msg-1' })
        : jsonResponse(user)
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    await store.dispatch(apiSlice.endpoints.updatePreferences.initiate({ theme: 'dark' })).unwrap();
    await store
      .dispatch(apiSlice.endpoints.updateUserPreferences.initiate({ language: 'ru' }))
      .unwrap();
    const created = await store
      .dispatch(
        apiSlice.endpoints.createContactMessage.initiate({
          email: 'a@b.c',
          body: 'Hello there',
        })
      )
      .unwrap();

    expect(created).toEqual({ id: 'msg-1' });
    const preferences = requests[0] as Request;
    const alias = requests[1] as Request;
    const message = requests[2] as Request;
    expect(new URL(preferences.url).pathname).toBe('/users/me/preferences');
    expect(preferences.method).toBe('PATCH');
    expect(JSON.parse(bodies[0] as string)).toEqual({ theme: 'dark' });
    expect(new URL(alias.url).pathname).toBe('/users/me/preferences');
    expect(alias.method).toBe('PATCH');
    expect(new URL(message.url).pathname).toBe('/public/contact/messages');
    expect(message.method).toBe('POST');
  });
});

// ============================================
// E2 PR0 endpoints: 204 handling, public URLs, admin mutations
// ============================================
describe('apiSlice E2 public content', () => {
  beforeEach(() => {
    authToken.clear();
    vi.restoreAllMocks();
  });

  it('turns 204 responses into null for about, contact and site settings', async () => {
    const { fetchMock, requests } = captureFetch(() => new Response(null, { status: 204 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const about = await store.dispatch(apiSlice.endpoints.getPublicAbout.initiate()).unwrap();
    const contact = await store.dispatch(apiSlice.endpoints.getContactContent.initiate()).unwrap();
    const settings = await store
      .dispatch(apiSlice.endpoints.getPublicSiteSettings.initiate())
      .unwrap();

    expect(about).toBeNull();
    expect(contact).toBeNull();
    expect(settings).toBeNull();
    expect(requests.map((request) => new URL(request.url).pathname)).toEqual([
      '/public/about',
      '/public/contact',
      '/public/site-settings',
    ]);
  });

  it('keeps a 200 [] response as an empty array', async () => {
    const { fetchMock } = captureFetch(() => jsonResponse([]));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store.dispatch(apiSlice.endpoints.getProjects.initiate()).unwrap();
    expect(result).toEqual([]);
  });

  it('hits all seven public endpoints with GET', async () => {
    const payloads: Record<string, unknown> = {
      '/public/about': { fullName: 'Ada', descriptions: [], stats: {}, ctaLabel: null },
      '/public/projects': [],
      '/public/skills': [],
      '/public/jobs': [],
      '/public/technologies': [],
      '/public/contact': {
        email: 'a@b.c',
        texts: {},
        formTexts: {},
        socialLinks: {},
      },
      '/public/site-settings': { resumeUrl: null },
    };
    const { fetchMock, requests } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      return jsonResponse(payloads[path]);
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    await Promise.all([
      store.dispatch(apiSlice.endpoints.getPublicAbout.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getProjects.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getSkills.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getJobs.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getTechnologies.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getContactContent.initiate()).unwrap(),
      store.dispatch(apiSlice.endpoints.getPublicSiteSettings.initiate()).unwrap(),
    ]);

    expect(requests.map((request) => new URL(request.url).pathname).sort()).toEqual(
      [
        '/public/about',
        '/public/projects',
        '/public/skills',
        '/public/jobs',
        '/public/technologies',
        '/public/contact',
        '/public/site-settings',
      ].sort()
    );
    for (const request of requests) {
      expect(request.method).toBe('GET');
    }
  });

  it('logs the x-request-id header when a response is an error', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { fetchMock } = captureFetch(
      () =>
        new Response(JSON.stringify({ title: 'Boom' }), {
          status: 500,
          headers: { 'content-type': 'application/json', 'x-request-id': 'req-42' },
        })
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    await expect(store.dispatch(apiSlice.endpoints.me.initiate()).unwrap()).rejects.toMatchObject({
      status: 500,
    });

    expect(errorSpy).toHaveBeenCalledWith(
      '[api] Request failed',
      expect.objectContaining({ status: 500, requestId: 'req-42' })
    );
    errorSpy.mockRestore();
  });

  it('sends project mutations to the right URLs/methods and invalidates Project', async () => {
    const project = {
      id: 'p1',
      title: 'Demo',
      description: { en: 'Demo', ru: 'Демо' },
      techIcons: [],
      link: null,
      image: '/images/projects/demo.webp',
      featured: false,
    };
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'DELETE') return new Response(null, { status: 204 });
      if (request.method === 'GET' && path === '/public/projects') return jsonResponse([]);
      return jsonResponse(project);
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const subscription = store.dispatch(apiSlice.endpoints.getProjects.initiate());
    await subscription;
    const getCount = () =>
      requests.filter(
        (request) =>
          request.method === 'GET' && new URL(request.url).pathname === '/public/projects'
      ).length;

    const createBody = {
      title: 'Demo',
      description: { en: 'Demo', ru: 'Демо' },
      techIcons: [],
      link: null,
      image: '/images/projects/demo.webp',
      featured: false,
    };
    await store.dispatch(apiSlice.endpoints.createProject.initiate(createBody)).unwrap();
    await vi.waitFor(() => expect(getCount()).toBeGreaterThanOrEqual(2));

    await store
      .dispatch(apiSlice.endpoints.updateProject.initiate({ id: 'p1', body: { title: 'New' } }))
      .unwrap();
    await store.dispatch(apiSlice.endpoints.deleteProject.initiate('p1')).unwrap();
    await vi.waitFor(() => expect(getCount()).toBeGreaterThanOrEqual(4));

    const mutations = requests.filter(
      (request) => new URL(request.url).pathname.startsWith('/projects') && request.method !== 'GET'
    );
    expect(
      mutations.map((request) => `${request.method} ${new URL(request.url).pathname}`)
    ).toEqual(['POST /projects', 'PUT /projects/p1', 'DELETE /projects/p1']);

    const mutationBodies = bodies.filter((_, index) => {
      const request = requests[index] as Request;
      return new URL(request.url).pathname.startsWith('/projects') && request.method !== 'GET';
    });
    expect(JSON.parse(mutationBodies[0] as string)).toEqual(createBody);
    expect(JSON.parse(mutationBodies[1] as string)).toEqual({ title: 'New' });
    subscription.unsubscribe();
  });

  it('wires skill/job/technology admin mutations', async () => {
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      if (request.method === 'DELETE') return new Response(null, { status: 204 });
      const path = new URL(request.url).pathname;
      if (path === '/skills') {
        return jsonResponse({
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [],
        });
      }
      if (path === '/technologies') {
        return jsonResponse({ key: 'react', url: 'https://cdn.example/react.svg' });
      }
      return jsonResponse({ id: 'j1', company: 'Co' });
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    await store
      .dispatch(
        apiSlice.endpoints.upsertSkillCategory.initiate({
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [],
        })
      )
      .unwrap();
    await store.dispatch(apiSlice.endpoints.deleteSkillCategory.initiate('frontend')).unwrap();
    await store
      .dispatch(apiSlice.endpoints.createJob.initiate({ company: 'Co' } as never))
      .unwrap();
    await store
      .dispatch(apiSlice.endpoints.updateJob.initiate({ id: 'j1', body: { company: 'New' } }))
      .unwrap();
    await store.dispatch(apiSlice.endpoints.deleteJob.initiate('j1')).unwrap();
    await store
      .dispatch(
        apiSlice.endpoints.upsertTechnology.initiate({
          key: 'react',
          url: 'https://cdn.example/react.svg',
        })
      )
      .unwrap();
    await store.dispatch(apiSlice.endpoints.deleteTechnology.initiate('react')).unwrap();

    expect(requests.map((request) => `${request.method} ${new URL(request.url).pathname}`)).toEqual(
      [
        'PUT /skills',
        'DELETE /skills/frontend',
        'POST /jobs',
        'PUT /jobs/j1',
        'DELETE /jobs/j1',
        'PUT /technologies',
        'DELETE /technologies/react',
      ]
    );
    expect(JSON.parse(bodies[5] as string)).toEqual({
      key: 'react',
      url: 'https://cdn.example/react.svg',
    });
  });

  it('updateSiteSettings PUTs the payload and refetches SiteSettings', async () => {
    const updated = { resumeUrl: 'https://cdn.example/resume.pdf' };
    const { fetchMock, requests, bodies } = captureFetch((request) =>
      request.method === 'PUT' ? jsonResponse(updated) : jsonResponse({ resumeUrl: null })
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const subscription = store.dispatch(apiSlice.endpoints.getSiteSettings.initiate());
    await subscription;
    const getCount = () =>
      requests.filter(
        (request) => request.method === 'GET' && new URL(request.url).pathname === '/site/settings'
      ).length;
    expect(getCount()).toBe(1);

    await store
      .dispatch(
        apiSlice.endpoints.updateSiteSettings.initiate({
          resumeUrl: 'https://cdn.example/resume.pdf',
        })
      )
      .unwrap();
    await vi.waitFor(() => expect(getCount()).toBeGreaterThanOrEqual(2));

    const putIndex = requests.findIndex((request) => request.method === 'PUT');
    expect(new URL((requests[putIndex] as Request).url).pathname).toBe('/site/settings');
    expect(JSON.parse(bodies[putIndex] as string)).toEqual({
      resumeUrl: 'https://cdn.example/resume.pdf',
    });
    subscription.unsubscribe();
  });

  it('updateSiteSettings invalidates SiteSettings so an active public settings subscription refetches', async () => {
    const initial = { resumeUrl: 'https://cdn.example/old.pdf' };
    const updated = { resumeUrl: 'https://cdn.example/new.pdf' };
    const { fetchMock, requests } = captureFetch((request) => {
      if (request.method === 'PUT') return jsonResponse(updated);
      const putHappened = requests.some((entry) => entry.method === 'PUT');
      return jsonResponse(putHappened ? updated : initial);
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();
    const selectPublicSettings = apiSlice.endpoints.getPublicSiteSettings.select();
    const readPublicSettings = () =>
      selectPublicSettings(store.getState() as Parameters<typeof selectPublicSettings>[0]);

    const subscription = store.dispatch(apiSlice.endpoints.getPublicSiteSettings.initiate());
    await subscription;
    const publicGetCount = () =>
      requests.filter(
        (request) =>
          request.method === 'GET' && new URL(request.url).pathname === '/public/site-settings'
      ).length;
    expect(publicGetCount()).toBe(1);
    expect(readPublicSettings().data).toEqual(initial);

    await store
      .dispatch(
        apiSlice.endpoints.updateSiteSettings.initiate({
          resumeUrl: updated.resumeUrl,
        })
      )
      .unwrap();

    await vi.waitFor(() => expect(publicGetCount()).toBeGreaterThanOrEqual(2));
    await vi.waitFor(() => expect(readPublicSettings().data).toEqual(updated));

    subscription.unsubscribe();
  });

  it('updateSiteSettings sends an explicit null resumeUrl to clear the link', async () => {
    const { fetchMock, requests, bodies } = captureFetch((request) =>
      request.method === 'PUT'
        ? jsonResponse({ resumeUrl: null })
        : jsonResponse({ resumeUrl: 'https://cdn.example/resume.pdf' })
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const result = await store
      .dispatch(apiSlice.endpoints.updateSiteSettings.initiate({ resumeUrl: null }))
      .unwrap();
    expect(result).toEqual({ resumeUrl: null });
    const putIndex = requests.findIndex((request) => request.method === 'PUT');
    expect(putIndex).toBeGreaterThanOrEqual(0);
    expect(new URL((requests[putIndex] as Request).url).pathname).toBe('/site/settings');
    expect(JSON.parse(bodies[putIndex] as string)).toEqual({ resumeUrl: null });
  });

  it('contact, skill, job and technology mutations invalidate their public tags', async () => {
    const counts: Record<string, number> = {};
    const { fetchMock } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'GET' && path.startsWith('/public/')) {
        counts[path] = (counts[path] ?? 0) + 1;
        if (path === '/public/contact') {
          return jsonResponse({ email: 'a@b.c', texts: {}, formTexts: {}, socialLinks: {} });
        }
        return jsonResponse([]);
      }
      if (request.method === 'DELETE') return new Response(null, { status: 204 });
      if (path === '/contact') {
        return jsonResponse({ email: 'a@b.c', texts: {}, formTexts: {}, socialLinks: {} });
      }
      if (path === '/skills') {
        return jsonResponse({ category: 'frontend', categoryName: 'Frontend', technologies: [] });
      }
      if (path === '/jobs') return jsonResponse({ id: 'j1', company: 'Co' });
      if (path === '/technologies') {
        return jsonResponse({ key: 'react', url: 'https://cdn.example/react.svg' });
      }
      return jsonResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const contactSub = store.dispatch(apiSlice.endpoints.getContactContent.initiate());
    const skillsSub = store.dispatch(apiSlice.endpoints.getSkills.initiate());
    const jobsSub = store.dispatch(apiSlice.endpoints.getJobs.initiate());
    const techSub = store.dispatch(apiSlice.endpoints.getTechnologies.initiate());
    await Promise.all([contactSub, skillsSub, jobsSub, techSub]);
    const initial = { ...counts };

    await store
      .dispatch(
        apiSlice.endpoints.updateContactContent.initiate({
          email: 'a@b.c',
          texts: {},
          formTexts: {},
          socialLinks: {},
        })
      )
      .unwrap();
    await vi.waitFor(() =>
      expect(counts['/public/contact']).toBeGreaterThan(initial['/public/contact'] as number)
    );

    await store
      .dispatch(
        apiSlice.endpoints.upsertSkillCategory.initiate({
          category: 'frontend',
          categoryName: 'Frontend',
          technologies: [],
        })
      )
      .unwrap();
    await vi.waitFor(() =>
      expect(counts['/public/skills']).toBeGreaterThan(initial['/public/skills'] as number)
    );

    await store
      .dispatch(apiSlice.endpoints.createJob.initiate({ company: 'Co' } as never))
      .unwrap();
    await vi.waitFor(() =>
      expect(counts['/public/jobs']).toBeGreaterThan(initial['/public/jobs'] as number)
    );

    await store
      .dispatch(
        apiSlice.endpoints.upsertTechnology.initiate({
          key: 'react',
          url: 'https://cdn.example/react.svg',
        })
      )
      .unwrap();
    await vi.waitFor(() =>
      expect(counts['/public/technologies']).toBeGreaterThan(
        initial['/public/technologies'] as number
      )
    );

    contactSub.unsubscribe();
    skillsSub.unsubscribe();
    jobsSub.unsubscribe();
    techSub.unsubscribe();
  });

  it('propagates 400/403/409 problem payloads with requestId and no session side effects', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const listener = vi.fn();
    window.addEventListener('unauthorized', listener);

    for (const status of [400, 403, 409]) {
      const problem = { title: `Problem ${status}`, detail: 'Nope', status };
      const { fetchMock } = captureFetch(
        () =>
          new Response(JSON.stringify(problem), {
            status,
            headers: { 'content-type': 'application/json', 'x-request-id': `req-${status}` },
          })
      );
      global.fetch = fetchMock as unknown as typeof fetch;
      const store = makeStore();

      await expect(
        store
          .dispatch(
            apiSlice.endpoints.updateAboutContent.initiate({
              fullName: 'Konstantine',
              descriptions: [],
              stats: {},
              ctaLabel: null,
              expectedUpdatedAt: '2026-10-28T10:00:00.000Z',
            })
          )
          .unwrap()
      ).rejects.toMatchObject({ status, data: problem, requestId: `req-${status}` });
      expect(store.getState().auth.user).toBeNull();
    }

    window.removeEventListener('unauthorized', listener);
    errorSpy.mockRestore();
    expect(listener).not.toHaveBeenCalled();
  });

  it('POSTs importContent with the dump payload and returns the ImportResult', async () => {
    const result = {
      dryRun: true,
      willWrite: true,
      applied: false,
      counts: {
        about: 1,
        contact: 1,
        projects: 2,
        skillCategories: 1,
        jobs: 1,
        technologies: 3,
        total: 9,
      },
      newCounts: {
        about: 1,
        contact: 1,
        projects: 2,
        skillCategories: 1,
        jobs: 1,
        technologies: 3,
        total: 9,
      },
      updatedCounts: {
        about: 0,
        contact: 0,
        projects: 0,
        skillCategories: 0,
        jobs: 0,
        technologies: 0,
        total: 0,
      },
      createdIds: {
        projects: ['p1', 'p2'],
        skillCategories: ['frontend'],
        jobs: ['j1'],
        technologies: ['react'],
      },
      updatedIds: { projects: [], skillCategories: [], jobs: [], technologies: [] },
      new: 9,
      updated: 0,
      errors: [],
      validationErrors: [],
      errorCount: 0,
      diff: ['+ project p1', '+ project p2'],
    };
    const dump = { about: { fullName: 'Ada' }, projects: [{ title: 'Demo' }] };
    const { fetchMock, requests, bodies } = captureFetch(() => jsonResponse(result));
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const returned = await store
      .dispatch(apiSlice.endpoints.importContent.initiate({ dump, dryRun: true }))
      .unwrap();

    const request = requests[0] as Request;
    expect(new URL(request.url).pathname).toBe('/content/import');
    expect(request.method).toBe('POST');
    expect(JSON.parse(bodies[0] as string)).toEqual({ dump, dryRun: true });
    expect(returned).toEqual(result);
  });

  it('importContent rejects a 400 validation problem with the RFC 7807 payload', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const problem = {
      type: 'urn:resume-api:content.import.validation',
      title: 'Import validation failed',
      detail: 'The dump has invalid entries',
      status: 400,
    };
    const { fetchMock, bodies } = captureFetch(
      () =>
        new Response(JSON.stringify(problem), {
          status: 400,
          headers: { 'content-type': 'application/problem+json', 'x-request-id': 'req-import' },
        })
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();
    const dump = { projects: 'not-an-array' };

    await expect(
      store.dispatch(apiSlice.endpoints.importContent.initiate({ dump, dryRun: false })).unwrap()
    ).rejects.toMatchObject({
      status: 400,
      data: problem,
      requestId: 'req-import',
    });
    expect(JSON.parse(bodies[0] as string)).toEqual({ dump, dryRun: false });
    errorSpy.mockRestore();
  });

  it('importContent invalidates all six content tags only after an applied import', async () => {
    const emptyCounts = {
      about: 0,
      contact: 0,
      projects: 0,
      skillCategories: 0,
      jobs: 0,
      technologies: 0,
      total: 0,
    };
    const emptyIds = { projects: [], skillCategories: [], jobs: [], technologies: [] };
    const dryRunResult = {
      dryRun: true,
      willWrite: true,
      applied: false,
      counts: emptyCounts,
      newCounts: emptyCounts,
      updatedCounts: emptyCounts,
      createdIds: emptyIds,
      updatedIds: emptyIds,
      new: 0,
      updated: 0,
      errors: [],
      validationErrors: [],
      errorCount: 0,
      diff: [],
    };
    const appliedResult = { ...dryRunResult, dryRun: false, applied: true };
    const getCounts: Record<string, number> = {};
    let importCalls = 0;
    const payloads: Record<string, unknown> = {
      '/public/about': { fullName: 'Ada', descriptions: [], stats: {}, ctaLabel: null },
      '/public/contact': { email: 'a@b.c', texts: {}, formTexts: {}, socialLinks: {} },
      '/public/projects': [],
      '/public/skills': [],
      '/public/jobs': [],
      '/public/technologies': [],
    };
    const { fetchMock } = captureFetch((request) => {
      const path = new URL(request.url).pathname;
      if (request.method === 'POST' && path === '/content/import') {
        importCalls += 1;
        return jsonResponse(importCalls === 1 ? dryRunResult : appliedResult);
      }
      if (request.method === 'GET' && path in payloads) {
        getCounts[path] = (getCounts[path] ?? 0) + 1;
        return jsonResponse(payloads[path]);
      }
      return jsonResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    const store = makeStore();

    const subscriptions = [
      store.dispatch(apiSlice.endpoints.getPublicAbout.initiate()),
      store.dispatch(apiSlice.endpoints.getContactContent.initiate()),
      store.dispatch(apiSlice.endpoints.getProjects.initiate()),
      store.dispatch(apiSlice.endpoints.getSkills.initiate()),
      store.dispatch(apiSlice.endpoints.getJobs.initiate()),
      store.dispatch(apiSlice.endpoints.getTechnologies.initiate()),
    ];
    await Promise.all(subscriptions);
    const paths = Object.keys(payloads);
    await vi.waitFor(() => {
      for (const path of paths) expect(getCounts[path]).toBe(1);
    });

    await store
      .dispatch(apiSlice.endpoints.importContent.initiate({ dump: { projects: [] }, dryRun: true }))
      .unwrap();
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (const path of paths) expect(getCounts[path]).toBe(1);

    await store
      .dispatch(
        apiSlice.endpoints.importContent.initiate({ dump: { projects: [] }, dryRun: false })
      )
      .unwrap();
    await vi.waitFor(() => {
      for (const path of paths) expect(getCounts[path]).toBeGreaterThanOrEqual(2);
    });

    for (const subscription of subscriptions) subscription.unsubscribe();
  });
});
