// ============================================
// AdminImportPage — page-level real-store tests (E12 content import)
// ============================================
//
// The page dispatches the REAL `apiSlice.importContent` mutation through the
// REAL storeReducers + apiSlice middleware, so these tests pin the wire
// contract: dry runs POST `{ dump, dryRun: true }`, applies POST
// `{ dump, dryRun: false }` only for an unchanged clean dry-run result.

import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiSlice, type ImportResult } from '@/shared/api';
import { storeReducers } from '@/storeReducers';
import { AdminImportPage } from './AdminImportPage';

// Identity-ish i18n that keeps the KEY visible and pins interpolation params.
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    language: 'en',
    setLanguage: vi.fn(),
    t: (key: string, params?: Record<string, unknown>) =>
      params
        ? `${key}(${Object.entries(params)
            .map(([name, value]) => `${name}=${String(value)}`)
            .join(',')})`
        : key,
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

const deferred = <T,>() => {
  let settle: ((value: T) => void) | undefined;
  const promise = new Promise<T>((resolve) => {
    settle = resolve;
  });
  return { promise, resolve: (value: T) => settle?.(value) };
};

const fullCounts = (value: number) => ({
  about: value,
  contact: value,
  projects: value,
  skillCategories: value,
  jobs: value,
  technologies: value,
  total: value,
});

const makeResult = (overrides: Partial<ImportResult> = {}): ImportResult => ({
  dryRun: true,
  willWrite: true,
  applied: false,
  counts: fullCounts(1),
  newCounts: fullCounts(1),
  updatedCounts: fullCounts(0),
  createdIds: {
    projects: ['p1'],
    skillCategories: [],
    jobs: [],
    technologies: [],
  },
  updatedIds: {
    projects: [],
    skillCategories: [],
    jobs: [],
    technologies: [],
  },
  new: 6,
  updated: 0,
  errors: [],
  validationErrors: [],
  errorCount: 0,
  diff: ['+ project p1'],
  ...overrides,
});

const createTestStore = () =>
  configureStore({
    reducer: storeReducers,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
  });

const renderPage = () => {
  const store = createTestStore();
  render(
    <Provider store={store}>
      <AdminImportPage />
    </Provider>
  );
  return store;
};

const textarea = () => screen.getByLabelText('adminImportTextareaLabel');
const fileInput = () => screen.getByLabelText('adminImportFileLabel');
const dryRunButton = () => screen.getByTestId('admin-import-dry-run');
const applyButton = () => screen.getByTestId('admin-import-apply');

const makeJsonFile = (content: string, name = 'dump.json') => {
  const file = new File([content], name, { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: () => Promise.resolve(content) });
  return file;
};

const dump = { about: { fullName: 'Ada' }, projects: [{ title: 'Demo' }] };
const dumpJson = JSON.stringify(dump);

const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = originalFetch;
});

afterEach(() => {
  global.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('AdminImportPage (E12 content import)', () => {
  it('renders the idle state, disables apply and blocks clicks before a dry run', () => {
    const { fetchMock, requests } = captureFetch(() => jsonResponse(makeResult()));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: 'adminImportTitle' })).toBeInTheDocument();
    expect(textarea()).toHaveValue('');
    expect(fileInput()).toHaveAttribute('accept', '.json,application/json');
    expect(applyButton()).toBeDisabled();

    fireEvent.click(applyButton());
    expect(requests).toHaveLength(0);
  });

  it('runs a dry run, sends dump with dryRun true and renders the full report', async () => {
    const result = makeResult({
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
        technologies: 2,
        total: 8,
      },
      updatedCounts: {
        about: 0,
        contact: 0,
        projects: 0,
        skillCategories: 0,
        jobs: 0,
        technologies: 1,
        total: 1,
      },
      new: 8,
      updated: 1,
      diff: ['+ project p1', '~ technology react'],
    });
    const { fetchMock, requests, bodies } = captureFetch(() => jsonResponse(result));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());

    const report = await screen.findByTestId('admin-import-report');
    expect(report).toBeInTheDocument();
    expect(screen.getByTestId('admin-import-report-status')).toHaveTextContent(
      'adminImportDryRunWillWrite'
    );
    expect(screen.getByTestId('admin-import-summary-new')).toHaveTextContent(
      'adminImportSummaryNew(count=8)'
    );
    expect(screen.getByTestId('admin-import-summary-updated')).toHaveTextContent(
      'adminImportSummaryUpdated(count=1)'
    );
    expect(screen.getByTestId('admin-import-summary-errors')).toHaveTextContent(
      'adminImportSummaryErrors(count=0)'
    );

    const projectsRow = screen.getByTestId('admin-import-count-projects');
    expect(within(projectsRow).getByText('adminImportEntityProjects')).toBeInTheDocument();
    expect(
      within(projectsRow)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual(['2', '2', '0']);
    const technologiesRow = screen.getByTestId('admin-import-count-technologies');
    expect(
      within(technologiesRow)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual(['3', '2', '1']);
    const totalRow = screen.getByTestId('admin-import-count-total');
    expect(
      within(totalRow)
        .getAllByRole('cell')
        .map((cell) => cell.textContent)
    ).toEqual(['9', '8', '1']);

    const diffItems = within(screen.getByTestId('admin-import-diff')).getAllByRole('listitem');
    expect(diffItems.map((item) => item.textContent)).toEqual([
      '+ project p1',
      '~ technology react',
    ]);
    expect(screen.queryByTestId('admin-import-diff-counter')).not.toBeInTheDocument();
    expect(applyButton()).toBeEnabled();

    expect(requests).toHaveLength(1);
    expect(new URL((requests[0] as Request).url).pathname).toBe('/content/import');
    expect((requests[0] as Request).method).toBe('POST');
    expect(JSON.parse(bodies[0] as string)).toEqual({ dump, dryRun: true });
  });

  it('applies the unchanged dump with dryRun false, shows loading and blocks duplicate clicks', async () => {
    const appliedGate = deferred<Response>();
    let postCount = 0;
    const dryRunResult = makeResult();
    const appliedResult = makeResult({
      dryRun: false,
      applied: true,
      diff: ['+ project p1'],
    });
    const { fetchMock, requests, bodies } = captureFetch((request) => {
      if (new URL(request.url).pathname === '/content/import') {
        postCount += 1;
        if (postCount === 1) return jsonResponse(dryRunResult);
        return appliedGate.promise;
      }
      return jsonResponse({});
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    expect(applyButton()).toBeEnabled();

    fireEvent.click(applyButton());
    fireEvent.click(applyButton());

    expect(await screen.findByTestId('admin-import-apply-loading')).toHaveTextContent(
      'adminImportApplyLoading'
    );
    expect(applyButton()).toBeDisabled();
    expect(dryRunButton()).toBeDisabled();
    expect(
      requests.filter((request) => new URL(request.url).pathname === '/content/import')
    ).toHaveLength(2);

    await act(async () => {
      appliedGate.resolve(jsonResponse(appliedResult));
      await appliedGate.promise;
    });

    expect(await screen.findByTestId('admin-import-applied')).toHaveTextContent(
      'adminImportApplied'
    );
    expect(screen.getByTestId('admin-import-applied')).toHaveAttribute('role', 'status');
    expect(screen.getByTestId('admin-import-report-status')).toHaveTextContent(
      'adminImportApplied'
    );
    expect(screen.queryByTestId('admin-import-apply-loading')).not.toBeInTheDocument();
    expect(applyButton()).toBeDisabled();
    expect(dryRunButton()).toBeEnabled();

    const postIndexes = requests.reduce<number[]>(
      (indexes, request, index) =>
        new URL(request.url).pathname === '/content/import' ? [...indexes, index] : indexes,
      []
    );
    expect(postIndexes).toHaveLength(2);
    expect(JSON.parse(bodies[postIndexes[0] as number] as string)).toEqual({
      dump,
      dryRun: true,
    });
    expect(JSON.parse(bodies[postIndexes[1] as number] as string)).toEqual({
      dump,
      dryRun: false,
    });
  });

  it('blocks apply when the dry-run report has errors or validationErrors', async () => {
    const result = makeResult({
      willWrite: false,
      errorCount: 2,
      errors: [{ path: 'projects[0].title', message: 'Required' }],
      validationErrors: [{ path: 'about.fullName', message: 'Too short' }],
      diff: [],
    });
    const { fetchMock, requests } = captureFetch(() => jsonResponse(result));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());

    await screen.findByTestId('admin-import-report');
    expect(screen.getByTestId('admin-import-report-status')).toHaveTextContent(
      'adminImportDryRunBlocked'
    );
    expect(screen.getByText('projects[0].title: Required')).toBeInTheDocument();
    expect(screen.getByText('about.fullName: Too short')).toBeInTheDocument();
    expect(screen.getByTestId('admin-import-summary-errors')).toHaveTextContent(
      'adminImportSummaryErrors(count=2)'
    );
    expect(screen.getByTestId('admin-import-diff-empty')).toHaveTextContent('adminImportDiffEmpty');
    expect(applyButton()).toBeDisabled();

    fireEvent.click(applyButton());
    expect(requests).toHaveLength(1);
  });

  it('blocks apply when willWrite is false and the report is empty', async () => {
    const result = makeResult({
      willWrite: false,
      newCounts: fullCounts(0),
      updatedCounts: fullCounts(0),
      new: 0,
      updated: 0,
      diff: [],
    });
    const { fetchMock, requests } = captureFetch(() => jsonResponse(result));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());

    await screen.findByTestId('admin-import-report');
    expect(screen.getByTestId('admin-import-report-status')).toHaveTextContent(
      'adminImportDryRunNoChanges'
    );
    expect(screen.getByTestId('admin-import-diff-empty')).toBeInTheDocument();
    expect(applyButton()).toBeDisabled();

    fireEvent.click(applyButton());
    expect(requests).toHaveLength(1);
  });

  it('resets the dry-run report and apply gate when the JSON changes', async () => {
    const { fetchMock } = captureFetch(() => jsonResponse(makeResult()));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    expect(applyButton()).toBeEnabled();

    fireEvent.change(textarea(), {
      target: { value: JSON.stringify({ ...dump, projects: [] }) },
    });

    expect(screen.queryByTestId('admin-import-report')).not.toBeInTheDocument();
    expect(applyButton()).toBeDisabled();
  });

  it('shows a parse error for malformed JSON and never calls the API', async () => {
    const { fetchMock, requests } = captureFetch(() => jsonResponse(makeResult()));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: '{not json' } });
    fireEvent.click(dryRunButton());

    const alert = await screen.findByTestId('admin-import-parse-error');
    expect(alert).toHaveTextContent('adminImportInvalidJson');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(requests).toHaveLength(0);
    expect(screen.queryByTestId('admin-import-report')).not.toBeInTheDocument();
    expect(applyButton()).toBeDisabled();
  });

  it('shows a ProblemDetails dry-run error for a 400 response', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const problem = {
      type: 'urn:resume-api:content.import.validation',
      title: 'Import validation failed',
      detail: 'Broken dump',
      status: 400,
    };
    const { fetchMock, requests } = captureFetch(() => jsonResponse(problem, 400));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());

    const alert = await screen.findByTestId('admin-import-dry-run-error');
    expect(alert).toHaveTextContent('Import validation failed: Broken dump');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(screen.queryByTestId('admin-import-report')).not.toBeInTheDocument();
    expect(requests).toHaveLength(1);
    errorSpy.mockRestore();
  });

  it('shows a ProblemDetails apply error for a 500 response and keeps the report', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let postCount = 0;
    const { fetchMock, requests } = captureFetch(() => {
      postCount += 1;
      if (postCount === 1) return jsonResponse(makeResult());
      return jsonResponse({ title: 'Boom' }, 500);
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    fireEvent.click(applyButton());

    const alert = await screen.findByTestId('admin-import-apply-error');
    expect(alert).toHaveTextContent('Boom (500)');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(screen.getByTestId('admin-import-report')).toBeInTheDocument();
    expect(screen.queryByTestId('admin-import-applied')).not.toBeInTheDocument();
    expect(applyButton()).toBeEnabled();
    expect(requests).toHaveLength(2);
    errorSpy.mockRestore();
  });

  it('reads a selected JSON file into the textarea and resets an existing report', async () => {
    const { fetchMock, bodies } = captureFetch(() => jsonResponse(makeResult()));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');

    const fileDump = { projects: [{ title: 'From file' }] };
    const fileJson = JSON.stringify(fileDump);
    fireEvent.change(fileInput(), {
      target: { files: [makeJsonFile(fileJson, 'dump.json')] },
    });

    await waitFor(() => expect(textarea()).toHaveValue(fileJson));
    expect(screen.queryByTestId('admin-import-report')).not.toBeInTheDocument();
    expect(applyButton()).toBeDisabled();

    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    expect(JSON.parse(bodies[bodies.length - 1] as string)).toEqual({
      dump: fileDump,
      dryRun: true,
    });
  });

  it('blocks input and requests while a file read is pending, then resets the report and uses file content', async () => {
    const readGate = deferred<string>();
    const file = new File(['pending'], 'deferred.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: () => readGate.promise });
    const { fetchMock, requests, bodies } = captureFetch(() => jsonResponse(makeResult()));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    expect(applyButton()).toBeEnabled();
    const requestsBeforeFile = requests.length;

    fireEvent.change(fileInput(), { target: { files: [file] } });

    expect(screen.queryByTestId('admin-import-report')).not.toBeInTheDocument();
    expect(textarea()).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    expect(dryRunButton()).toBeDisabled();
    expect(applyButton()).toBeDisabled();

    fireEvent.change(textarea(), { target: { value: '{invalid' } });
    fireEvent.click(dryRunButton());
    fireEvent.click(applyButton());
    expect(requests).toHaveLength(requestsBeforeFile);
    expect(textarea()).toHaveValue(dumpJson);

    const fileDump = { projects: [{ title: 'From deferred file' }] };
    const fileJson = JSON.stringify(fileDump);
    await act(async () => {
      readGate.resolve(fileJson);
      await readGate.promise;
    });

    await waitFor(() => expect(textarea()).toHaveValue(fileJson));
    expect(textarea()).toBeEnabled();
    expect(fileInput()).toBeEnabled();
    expect(dryRunButton()).toBeEnabled();
    expect(applyButton()).toBeDisabled();
    expect(screen.queryByTestId('admin-import-report')).not.toBeInTheDocument();

    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    expect(JSON.parse(bodies[bodies.length - 1] as string)).toEqual({
      dump: fileDump,
      dryRun: true,
    });
  });

  it('shows adminImportFileReadError and releases busy state when reading a file fails', async () => {
    const file = new File(['broken'], 'broken.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', {
      value: () => Promise.reject(new Error('read failed')),
    });
    const { fetchMock, requests } = captureFetch(() => jsonResponse(makeResult()));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(fileInput(), { target: { files: [file] } });

    const alert = await screen.findByTestId('admin-import-file-error');
    expect(alert).toHaveTextContent('adminImportFileReadError');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(textarea()).toBeEnabled();
    expect(fileInput()).toBeEnabled();
    expect(dryRunButton()).toBeEnabled();
    expect(applyButton()).toBeDisabled();
    expect(requests).toHaveLength(0);
  });

  it('ignores a pending file read that resolves after unmount', async () => {
    const readGate = deferred<string>();
    const file = new File(['pending'], 'deferred.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: () => readGate.promise });
    const { fetchMock, requests } = captureFetch(() => jsonResponse(makeResult()));
    global.fetch = fetchMock as unknown as typeof fetch;

    const store = createTestStore();
    const { unmount } = render(
      <Provider store={store}>
        <AdminImportPage />
      </Provider>
    );
    fireEvent.change(fileInput(), { target: { files: [file] } });
    expect(dryRunButton()).toBeDisabled();
    unmount();

    await act(async () => {
      readGate.resolve(dumpJson);
      await readGate.promise;
    });
    expect(requests).toHaveLength(0);
  });

  it('ignores a pending dry-run that resolves after unmount', async () => {
    const dryRunGate = deferred<Response>();
    const { fetchMock, requests } = captureFetch(() => dryRunGate.promise);
    global.fetch = fetchMock as unknown as typeof fetch;

    const store = createTestStore();
    const { unmount } = render(
      <Provider store={store}>
        <AdminImportPage />
      </Provider>
    );
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    expect(await screen.findByTestId('admin-import-dry-run-loading')).toBeInTheDocument();
    unmount();

    await act(async () => {
      dryRunGate.resolve(jsonResponse(makeResult()));
      await dryRunGate.promise;
    });
    expect(requests).toHaveLength(1);
  });

  it('ignores a pending apply that resolves after unmount', async () => {
    const applyGate = deferred<Response>();
    let postCount = 0;
    const { fetchMock, requests } = captureFetch(() => {
      postCount += 1;
      if (postCount === 1) return jsonResponse(makeResult());
      return applyGate.promise;
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const store = createTestStore();
    const { unmount } = render(
      <Provider store={store}>
        <AdminImportPage />
      </Provider>
    );
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    fireEvent.click(applyButton());
    expect(await screen.findByTestId('admin-import-apply-loading')).toBeInTheDocument();
    unmount();

    await act(async () => {
      applyGate.resolve(jsonResponse(makeResult({ dryRun: false, applied: false })));
      await applyGate.promise;
    });
    expect(requests).toHaveLength(2);
  });

  it('does not show success or allow apply when the apply response has applied false', async () => {
    const applyGate = deferred<Response>();
    let postCount = 0;
    const { fetchMock, requests } = captureFetch(() => {
      postCount += 1;
      if (postCount === 1) return jsonResponse(makeResult());
      return applyGate.promise;
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    await screen.findByTestId('admin-import-report');
    fireEvent.click(applyButton());
    expect(await screen.findByTestId('admin-import-apply-loading')).toBeInTheDocument();

    await act(async () => {
      applyGate.resolve(jsonResponse(makeResult({ dryRun: false, applied: false })));
      await applyGate.promise;
    });

    await waitFor(() =>
      expect(screen.queryByTestId('admin-import-apply-loading')).not.toBeInTheDocument()
    );
    expect(screen.queryByTestId('admin-import-applied')).not.toBeInTheDocument();
    expect(screen.getByTestId('admin-import-report-status')).not.toHaveTextContent(
      'adminImportApplied'
    );
    expect(applyButton()).toBeDisabled();
    expect(requests).toHaveLength(2);
  });

  it('shows loading while a dry run is pending and prevents duplicate requests', async () => {
    const gate = deferred<Response>();
    const { fetchMock, requests } = captureFetch(() => gate.promise);
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());
    fireEvent.click(dryRunButton());

    expect(await screen.findByTestId('admin-import-dry-run-loading')).toHaveTextContent(
      'adminImportDryRunLoading'
    );
    expect(dryRunButton()).toBeDisabled();
    expect(applyButton()).toBeDisabled();
    expect(textarea()).toBeDisabled();
    expect(fileInput()).toBeDisabled();
    expect(requests).toHaveLength(1);

    await act(async () => {
      gate.resolve(jsonResponse(makeResult()));
      await gate.promise;
    });

    await screen.findByTestId('admin-import-report');
    expect(screen.queryByTestId('admin-import-dry-run-loading')).not.toBeInTheDocument();
    expect(dryRunButton()).toBeEnabled();
    expect(textarea()).toBeEnabled();
    expect(requests).toHaveLength(1);
  });

  it('bounds long diff lists and shows the shown/total counter', async () => {
    const diff = Array.from({ length: 75 }, (_, index) => `line ${index + 1}`);
    const { fetchMock } = captureFetch(() => jsonResponse(makeResult({ diff })));
    global.fetch = fetchMock as unknown as typeof fetch;

    renderPage();
    fireEvent.change(textarea(), { target: { value: dumpJson } });
    fireEvent.click(dryRunButton());

    await screen.findByTestId('admin-import-report');
    const items = within(screen.getByTestId('admin-import-diff')).getAllByRole('listitem');
    expect(items).toHaveLength(50);
    expect(items[0]).toHaveTextContent('line 1');
    expect(items[49]).toHaveTextContent('line 50');
    expect(screen.getByTestId('admin-import-diff-counter')).toHaveTextContent(
      'adminImportDiffCounter(shown=50,total=75)'
    );
  });
});
