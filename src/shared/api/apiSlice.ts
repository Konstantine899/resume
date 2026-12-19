// ============================================
// apiSlice — RTK Query (fetchBaseQuery + reauth)
// ============================================
//
// Plan 2 step 2: swapped the stub base query for a real fetchBaseQuery
// with a reauth wrapper. The access token lives in memory (authToken) and
// is attached as a Bearer header; on a 401 the wrapper calls
// /auth/refresh once and retries the original request. Logout wipes the
// in-memory token.
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { authToken } from './authToken';
import { getRequestId } from './problem';
import { publishAboutUpdate } from '@/shared/lib/contentSync/contentSync';
import { removeMedia } from '@/shared/lib/imageUpload';
import type {
  AuthCredentials,
  AuthTokenResponse,
  AuthUser,
  AboutContentDto,
  ContactContentDto,
  CreateContactMessageInput,
  ContactMessageAdminDto,
  ListContactMessagesQuery,
  ContactMessageAdminStatus,
  JobCreateDto,
  JobUpdateDto,
  ProjectCreateDto,
  ProjectUpdateDto,
  PublicAboutDto,
  PublicJobDto,
  PublicProjectDto,
  PublicSkillCategoryDto,
  PublicTechnologyDto,
  RegisterCredentials,
  SiteSettingsDto,
  SkillCategoryUpsertDto,
  TechnologyUpsertDto,
  UpdateAboutPortraitArg,
  UpdateAboutPortraitResult,
  UpdatePreferencesInput,
} from './types';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000',
  credentials: 'include',
  prepareHeaders: (headers) => {
    const token = authToken.getAccessToken();
    if (token) headers.set('authorization', `Bearer ${token}`);
    return headers;
  },
});

const responseOf = (meta: unknown): Response | undefined => {
  if (typeof meta !== 'object' || meta === null) return undefined;
  const response = (meta as { response?: unknown }).response;
  return typeof Response !== 'undefined' && response instanceof Response ? response : undefined;
};

/**
 * `fetchBaseQuery` resolves an empty 204 body to `''` (or `undefined`); public
 * endpoints contractually return `null` for "nothing configured". Normalize
 * at the base-query layer so every endpoint (and reauth retry) sees `null`.
 * `200 []` is untouched.
 */
const noContentBaseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extraOptions
) => {
  const result = await rawBaseQuery(args, api, extraOptions);

  if (result.error) {
    const requestId = getRequestId(result);
    // eslint-disable-next-line no-console
    console.error('[api] Request failed', {
      status: result.error.status,
      requestId,
    });
    // `.unwrap()` rejects with `result.error` only (no `meta.response`), so
    // carry the observed request id on the error itself for callers.
    if (requestId) {
      const error: FetchBaseQueryError = Object.assign({}, result.error, { requestId });
      return { ...result, error };
    }
    return result;
  }

  const response = responseOf(result.meta);
  if (response?.status === 204) {
    return { data: null, meta: result.meta };
  }
  return result;
};

export const baseQuery = noContentBaseQuery;

/**
 * RTK 2.13 does not accept `refetchOnFocus`/`refetchOnReconnect` on an
 * endpoint definition; they are subscription options passed to `initiate`
 * (or a hook). Public content queries pass this object; admin/auth endpoints
 * do not, so they stay inert on focus/reconnect.
 */
export const PUBLIC_QUERY_SUBSCRIPTION_OPTIONS = {
  refetchOnFocus: true,
  refetchOnReconnect: true,
} as const;

const SKIPS_REAUTH = (url: string): boolean =>
  url === '/auth/refresh' ||
  url === '/auth/login' ||
  url === '/auth/register' ||
  url.endsWith('/auth/refresh') ||
  url.endsWith('/auth/login') ||
  url.endsWith('/auth/register');

function requestUrl(args: string | FetchArgs): string {
  if (typeof args === 'string') return args;
  return String(args.url ?? '');
}

let refreshInFlight: Promise<AuthTokenResponse | null> | null = null;

async function refreshOnce(
  api: Parameters<BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>>[1],
  extraOptions: Parameters<BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>>[2]
): Promise<AuthTokenResponse | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const refreshResult = await noContentBaseQuery(
        { url: '/auth/refresh', method: 'POST' },
        api,
        extraOptions
      );
      if (refreshResult.error) return null;
      const data = refreshResult.data as AuthTokenResponse;
      if (data?.accessToken) authToken.setAccessToken(data.accessToken);
      return data ?? null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/**
 * Reauth wrapper: on HTTP 401, attempt a single refresh and retry the
 * original request. Any other error (or a failed refresh) is returned
 * unchanged.
 */
export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const url = requestUrl(args);
  const result = await noContentBaseQuery(args, api, extraOptions);

  if (!(result.error && result.error.status === 401)) {
    return result;
  }

  if (SKIPS_REAUTH(url)) {
    // Login/register/refresh failures never trigger another refresh.
    if (url.endsWith('/auth/refresh')) {
      authToken.clearAccessToken();
      api.dispatch({ type: 'auth/signedOut' });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('unauthorized'));
      }
    }
    return result;
  }

  const refreshed = await refreshOnce(api, extraOptions);
  if (refreshed?.accessToken) {
    return noContentBaseQuery(args, api, extraOptions);
  }

  authToken.clearAccessToken();
  api.dispatch({ type: 'auth/signedOut' });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('unauthorized'));
  }
  return result;
};

export const reauthBaseQuery = baseQueryWithReauth;

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'AboutContent',
    'SiteSettings',
    'Project',
    'SkillCategory',
    'Job',
    'Technology',
    'ContactContent',
  ] as const,
  endpoints: (builder) => ({
    // ============================================
    // Public content queries (E2 PR0)
    // ============================================
    getPublicAbout: builder.query<PublicAboutDto | null, void>({
      query: () => '/public/about',
      providesTags: ['AboutContent'],
    }),
    getProjects: builder.query<PublicProjectDto[], void>({
      query: () => '/public/projects',
      providesTags: ['Project'],
    }),
    getSkills: builder.query<PublicSkillCategoryDto[], void>({
      query: () => '/public/skills',
      providesTags: ['SkillCategory'],
    }),
    getJobs: builder.query<PublicJobDto[], void>({
      query: () => '/public/jobs',
      providesTags: ['Job'],
    }),
    getTechnologies: builder.query<PublicTechnologyDto[], void>({
      query: () => '/public/technologies',
      providesTags: ['Technology'],
    }),
    getContactContent: builder.query<ContactContentDto | null, void>({
      query: () => '/public/contact',
      providesTags: ['ContactContent'],
    }),
    getPublicSiteSettings: builder.query<SiteSettingsDto | null, void>({
      query: () => '/public/site-settings',
      providesTags: ['SiteSettings'],
    }),

    /** PUT the whole Contact document — flat body, full replace. */
    updateContactContent: builder.mutation<ContactContentDto, ContactContentDto>({
      query: (content) => ({ url: '/contact', method: 'PUT', body: content }),
      invalidatesTags: ['ContactContent'],
    }),

    // ============================================
    // Admin mutations (E2 PR0 §3.1)
    // ============================================
    createProject: builder.mutation<PublicProjectDto, ProjectCreateDto>({
      query: (body) => ({ url: '/projects', method: 'POST', body }),
      invalidatesTags: ['Project'],
    }),
    updateProject: builder.mutation<PublicProjectDto, { id: string; body: ProjectUpdateDto }>({
      query: ({ id, body }) => ({ url: `/projects/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Project'],
    }),
    deleteProject: builder.mutation<void, string>({
      query: (id) => ({ url: `/projects/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Project'],
    }),
    upsertSkillCategory: builder.mutation<PublicSkillCategoryDto, SkillCategoryUpsertDto>({
      query: (body) => ({ url: '/skills', method: 'PUT', body }),
      invalidatesTags: ['SkillCategory'],
    }),
    deleteSkillCategory: builder.mutation<void, string>({
      query: (category) => ({ url: `/skills/${category}`, method: 'DELETE' }),
      invalidatesTags: ['SkillCategory'],
    }),
    createJob: builder.mutation<PublicJobDto, JobCreateDto>({
      query: (body) => ({ url: '/jobs', method: 'POST', body }),
      invalidatesTags: ['Job'],
    }),
    updateJob: builder.mutation<PublicJobDto, { id: string; body: JobUpdateDto }>({
      query: ({ id, body }) => ({ url: `/jobs/${id}`, method: 'PUT', body }),
      invalidatesTags: ['Job'],
    }),
    deleteJob: builder.mutation<void, string>({
      query: (id) => ({ url: `/jobs/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Job'],
    }),
    upsertTechnology: builder.mutation<PublicTechnologyDto, TechnologyUpsertDto>({
      query: (body) => ({ url: '/technologies', method: 'PUT', body }),
      invalidatesTags: ['Technology'],
    }),
    deleteTechnology: builder.mutation<void, string>({
      query: (key) => ({ url: `/technologies/${key}`, method: 'DELETE' }),
      invalidatesTags: ['Technology'],
    }),

    // WU-14 (admin-about-table): unchanged persist-through-seam behavior.
    updateAboutPortrait: builder.mutation<UpdateAboutPortraitResult, UpdateAboutPortraitArg>({
      queryFn: async (arg) => {
        const { content, persist } = arg;
        if (!(await persist(content))) {
          return { error: { status: 500, data: { message: 'persist-failed' } } };
        }
        return { data: { document: content } };
      },
      invalidatesTags: ['AboutContent'],
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          publishAboutUpdate(
            (data as { document?: { updatedAt?: string } }).document?.updatedAt ??
              new Date().toISOString()
          );
        } catch {
          // Failure state remains local; callers surface toast.
        }
      },
    }),

    // Auth endpoints (Plan 2 step 2).
    login: builder.mutation<AuthTokenResponse, AuthCredentials>({
      query: (credentials) => ({
        url: '/auth/login',
        method: 'POST',
        body: credentials,
      }),
      transformResponse: (response: unknown) => {
        const data = response as AuthTokenResponse;
        authToken.setAccessToken(data.accessToken);
        return data;
      },
    }),
    register: builder.mutation<AuthTokenResponse, RegisterCredentials>({
      query: (credentials) => ({
        url: '/auth/register',
        method: 'POST',
        body: credentials,
      }),
      transformResponse: (response: unknown) => {
        const data = response as AuthTokenResponse;
        authToken.setAccessToken(data.accessToken);
        return data;
      },
    }),
    refresh: builder.mutation<AuthTokenResponse, void>({
      query: () => ({ url: '/auth/refresh', method: 'POST' }),
      transformResponse: (response: unknown) => {
        const data = response as AuthTokenResponse;
        authToken.setAccessToken(data.accessToken);
        return data;
      },
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          // Logout errors still wipe the local token.
        }
        authToken.clearAccessToken();
      },
    }),
    me: builder.query<AuthUser, void>({
      query: () => '/auth/me',
    }),
    // Preferences (Phase A backend): partial update of the current user's
    // theme/language. Anonymous callers never reach here.
    updatePreferences: builder.mutation<AuthUser, UpdatePreferencesInput>({
      query: (body) => ({ url: '/users/me/preferences', method: 'PATCH', body }),
      transformResponse: (response: unknown) => response as AuthUser,
    }),
    // Compatibility alias.
    updateUserPreferences: builder.mutation<AuthUser, UpdatePreferencesInput>({
      query: (body) => ({ url: '/users/me/preferences', method: 'PATCH', body }),
      transformResponse: (response: unknown) => response as AuthUser,
    }),

    // Contact ingestion (plan-contact-crm, Variant A).
    createContactMessage: builder.mutation<{ id: string }, CreateContactMessageInput>({
      query: (body) => ({ url: '/public/contact/messages', method: 'POST', body }),
      transformResponse: (response: unknown) => response as { id: string },
    }),
    // Site settings (Phase A backend): global resume download URL.
    getSiteSettings: builder.query<SiteSettingsDto, void>({
      query: () => '/site/settings',
      providesTags: ['SiteSettings'],
    }),
    updateSiteSettings: builder.mutation<SiteSettingsDto, Partial<SiteSettingsDto>>({
      query: (body) => ({ url: '/site/settings', method: 'PUT', body }),
      invalidatesTags: ['SiteSettings'],
    }),
    getAboutContent: builder.query<AboutContentDto, void>({
      query: () => '/about',
      providesTags: ['AboutContent'],
    }),
    updateAboutContent: builder.mutation<AboutContentDto, AboutContentDto>({
      query: (body) => ({ url: '/about', method: 'PUT', body }),
      invalidatesTags: ['AboutContent'],
      async onQueryStarted(_arg, { queryFulfilled }) {
        try {
          const { data, meta } = await queryFulfilled;
          publishAboutUpdate(
            (data as { updatedAt?: string }).updatedAt ?? new Date().toISOString()
          );
          const headers = (meta as { response?: { headers?: Headers } } | undefined)?.response
            ?.headers;
          const replacedKey = headers?.get('x-replaced-media-key');
          if (typeof replacedKey === 'string' && replacedKey.trim().length > 0) {
            void removeMedia(replacedKey.trim()).catch(() => undefined);
          }
        } catch {
          // Failure state remains local; callers surface toast.
        }
      },
      transformResponse: (response: unknown) => response as AboutContentDto,
    }),

    // Contact messages (admin inbox, Phase 4).
    getContactMessages: builder.query<ContactMessageAdminDto[], ListContactMessagesQuery | void>({
      query: (arg) => {
        const q = (arg as ListContactMessagesQuery | undefined) ?? {};
        const params = new URLSearchParams();
        if (q.status && q.status !== 'ALL') params.set('status', q.status);
        if (q.skip !== undefined) params.set('skip', String(q.skip));
        if (q.take !== undefined) params.set('take', String(q.take));
        const qs = params.toString();
        return '/admin/contact/messages' + (qs ? `?${qs}` : '');
      },
    }),
    updateContactMessageStatus: builder.mutation<
      ContactMessageAdminDto,
      { id: string; status: ContactMessageAdminStatus }
    >({
      query: ({ id, status }) => ({
        url: `/admin/contact/messages/${id}`,
        method: 'PATCH',
        body: { status },
      }),
    }),
  }),
});

// Hooks are not exported: the project uses the RTK Query core subpath
// (`@reduxjs/toolkit/query`) on purpose and calls `.initiate()` directly.
