// ============================================
// ProjectCard tests (mywork-detail-table WU-1, E2 §4.2)
// ============================================
//
// RED-first contract: default collapsed (caption outside the Card, no
// table in the DOM), expand/collapse ARA roundtrip (stable contentId,
// aria-controls ONLY on the collapse button), the read-only detail
// table (scalar rows + data-gated optional rows), header badges, and
// the header action callbacks. E2 §4.2: row actions dispatch the
// `updateProject` mutation with a partial body (id rides the arg, never
// the body; an empty image is omitted), RFC 7807 failures surface in an
// alert + error toast and log the `x-request-id`, unsafe links render
// as plain text and media keys preview through `mediaUrl`.

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Project } from '@/entities/Project';
import { TECHNOLOGIES_SEED } from '@/entities/Technology';
import { MEDIA_BASE } from '@/shared/lib/media';
import { ProjectCard } from './ProjectCard';

// Deterministic labels: t(key) => key — assertions target raw i18n keys.
// Rendered options as `${key}:${value}` (expand/collapse/field-tooltip
// aria-labels stay addressable).
vi.mock('@/shared/lib/i18n/hooks', () => ({
  useLanguage: () => ({
    t: (key: string, options?: Record<string, string>) =>
      options ? `${key}:${Object.values(options)[0]}` : key,
    language: 'en',
    setLanguage: vi.fn(),
    toggleLanguage: vi.fn(),
    isTransitioning: false,
  }),
}));

// E2 §4.2 mutation seam: the card dispatches `updateProject.initiate` with
// `{ id, body }`; the id travels in the arg, never in the body.
const { updateCalls, requestState, addToastMock } = vi.hoisted(() => ({
  updateCalls: [] as Array<{ id: string; body: Record<string, unknown> }>,
  requestState: { error: null as unknown },
  addToastMock: vi.fn(),
}));

const okResult = (value: unknown) => {
  const promise = Promise.resolve(value);
  return Object.assign(promise, { unwrap: () => promise });
};

const errorResult = (error: unknown) => {
  const promise = Promise.reject(error);
  return Object.assign(promise, { unwrap: () => promise });
};

vi.mock('@/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/api')>();
  return {
    ...actual,
    apiSlice: {
      ...actual.apiSlice,
      endpoints: {
        ...actual.apiSlice.endpoints,
        updateProject: {
          ...actual.apiSlice.endpoints.updateProject,
          initiate: ((arg: { id: string; body: Record<string, unknown> }) => {
            updateCalls.push(arg);
            const result =
              requestState.error !== null ? errorResult(requestState.error) : okResult({});
            return () => result;
          }) as unknown as typeof actual.apiSlice.endpoints.updateProject.initiate,
        },
      },
    },
  };
});

vi.mock('react-redux', () => ({
  useDispatch:
    () =>
    (action: unknown): unknown =>
      typeof action === 'function' ? (action as () => unknown)() : action,
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ myWork: [], technologies: TECHNOLOGIES_SEED }),
}));

vi.mock('@/shared/lib/contexts/ToastContext', () => ({
  useToast: () => ({ addToast: addToastMock }),
}));

/** RFC 7807 error carrying a real Response with x-request-id (log contract). */
const problemError = (requestId = 'req-card-1') => ({
  status: 409,
  data: {
    title: 'Conflict',
    detail: 'Project was changed elsewhere',
    status: 409,
  },
  meta: {
    response: new Response(null, {
      status: 409,
      headers: { 'x-request-id': requestId },
    }),
  },
});

const makeProject = (patch: Partial<Project> = {}): Project => ({
  id: 'p1',
  title: 'Shop',
  description: { en: 'An ecommerce platform', ru: 'Интернет-магазин' },
  techIcons: ['react', 'nextjs'],
  link: 'https://shop.example',
  image: '/images/projects/shop.png',
  category: 'ecommerce',
  status: 'completed',
  featured: true,
  role: { en: 'Lead', ru: 'Тимлид' },
  metrics: ['1M+ users', 'p95 120ms'],
  year: 2024,
  ...patch,
});

const PROJECT = makeProject();

const renderCard = (
  project: Project = PROJECT,
  props: Partial<React.ComponentProps<typeof ProjectCard>> = {}
) => {
  const defaults = { onEdit: vi.fn(), onDelete: vi.fn() };
  const merged = { ...defaults, ...props };
  render(<ProjectCard project={project} {...merged} />);
  return merged;
};

const expandCard = (title = PROJECT.title) =>
  fireEvent.click(screen.getByRole('button', { name: `adminMyWorkExpand:${title}` }));

describe('ProjectCard', () => {
  // ---- R-1: collapse chrome ----

  it('is collapsed by default: caption outside the Card, no table in the document', () => {
    renderCard();

    expect(screen.getByText(PROJECT.title)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(
      screen.getByRole('button', { name: `adminMyWorkExpand:${PROJECT.title}` })
    ).toHaveAttribute('aria-expanded', 'true');
    // Skills ARA gotcha: expanded state carries NO aria-controls (the
    // target is unmounted — a dangling idref fails axe 4.13).
    expect(
      screen.getByRole('button', { name: `adminMyWorkExpand:${PROJECT.title}` })
    ).not.toHaveAttribute('aria-controls');
  });

  it('expands into the detail table with a stable content id, and collapses back', () => {
    renderCard();

    expandCard();

    const collapse = screen.getByRole('button', {
      name: `adminMyWorkCollapse:${PROJECT.title}`,
    });
    expect(collapse).toHaveAttribute('aria-expanded', 'false');
    const contentId = collapse.getAttribute('aria-controls');
    expect(contentId).toBeTruthy();
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(document.getElementById(contentId as string)).not.toBeNull();

    fireEvent.click(collapse);

    expect(screen.queryByRole('table')).toBeNull();
    const expand = screen.getByRole('button', {
      name: `adminMyWorkExpand:${PROJECT.title}`,
    });
    expect(expand).toHaveAttribute('aria-expanded', 'true');
    expect(expand).not.toHaveAttribute('aria-controls');
  });

  // ---- R-2: header ----

  it('renders the expanded header with the title and status/featured badges', () => {
    renderCard();
    expandCard();

    // Scoped to the heading: the status string ALSO lives in the table
    // cell below (getByText would be ambiguous).
    const header = screen.getByRole('heading', { level: 3, name: /Shop/ });
    expect(header).toBeInTheDocument();
    expect(within(header).getByText('completed')).toBeInTheDocument();
    expect(within(header).getByText('projectFieldFeatured')).toBeInTheDocument();
  });

  it('omits the featured badge when the record is not featured', () => {
    renderCard(makeProject({ featured: false }));
    expandCard();

    expect(screen.queryByText('projectFieldFeatured')).toBeNull();
  });

  // ---- R-2: header actions (D2 parity) ----

  it('invokes onEdit with the project and onDelete with the id from the header actions', () => {
    const { onEdit, onDelete } = renderCard();
    expandCard();

    fireEvent.click(screen.getByRole('button', { name: 'projectEdit' }));
    expect(onEdit).toHaveBeenCalledWith(PROJECT);

    fireEvent.click(screen.getByRole('button', { name: 'projectDelete' }));
    expect(onDelete).toHaveBeenCalledWith(PROJECT.id);
  });

  it('exposes the header actions row under a stable per-record test id', () => {
    renderCard();
    expandCard();

    expect(screen.getByTestId(`project-card-actions-${PROJECT.id}`)).toBeInTheDocument();
  });

  // ---- R-A1: row-level actions on the COLLAPSED caption (issue #242) ----

  it('shows edit + delete buttons on the collapsed caption (every row carries actions)', () => {
    renderCard();

    // Collapsed: no expand needed — the actions live beside the caption.
    expect(screen.getByRole('button', { name: 'projectEdit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'projectDelete' })).toBeInTheDocument();
  });

  it('invokes onEdit/onDelete from the collapsed caption without expanding', () => {
    const { onEdit, onDelete } = renderCard();

    fireEvent.click(screen.getByRole('button', { name: 'projectEdit' }));
    expect(onEdit).toHaveBeenCalledWith(PROJECT);

    fireEvent.click(screen.getByRole('button', { name: 'projectDelete' }));
    expect(onDelete).toHaveBeenCalledWith(PROJECT.id);
    // The card stayed collapsed (no table leak from an action click).
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('reveals action tooltips on hover (A14: kit Tooltip is hover-only)', async () => {
    renderCard();

    const edit = screen.getByRole('button', { name: 'projectEdit' });
    fireEvent.mouseEnter(edit);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('projectEdit');
    fireEvent.mouseLeave(edit);
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  });

  // ---- R-4: honest data (field rows) ----

  it('renders scalar field rows for the full record', () => {
    renderCard();
    expandCard();

    expect(screen.getByText('projectFieldTitle')).toBeInTheDocument();
    // Scoped: the title ALSO lives in the h3 header.
    expect(within(screen.getByRole('table')).getByText('Shop')).toBeInTheDocument();
    expect(screen.getByText('projectFieldCategory')).toBeInTheDocument();
    expect(screen.getByText('ecommerce')).toBeInTheDocument();
    expect(screen.getByText('projectFieldStatus')).toBeInTheDocument();
    expect(screen.getByText('projectFieldYear')).toBeInTheDocument();
    expect(screen.getByText('2024')).toBeInTheDocument();
    expect(screen.getByText('projectFieldLink')).toBeInTheDocument();
    expect(screen.getByText('https://shop.example')).toBeInTheDocument();
    expect(screen.getByText('projectFieldRole')).toBeInTheDocument();
    expect(screen.getByText('EN: Lead')).toBeInTheDocument();
    expect(screen.getByText('projectFieldTechIcons')).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('Next.js')).toBeInTheDocument();
    expect(screen.getByText('projectFieldImage')).toBeInTheDocument();
    expect(screen.getByText('/images/projects/shop.png')).toBeInTheDocument();
  });

  it('renders the description row with both locale lines', () => {
    renderCard();
    expandCard();

    expect(screen.getByText('projectFieldDescription')).toBeInTheDocument();
    expect(screen.getByText('EN: An ecommerce platform')).toBeInTheDocument();
    expect(screen.getByText('RU: Интернет-магазин')).toBeInTheDocument();
  });

  it('renders one row per metric with the label riding the first row', () => {
    renderCard();
    expandCard();

    expect(screen.getByText('projectFieldMetrics')).toBeInTheDocument();
    expect(screen.getByText('1M+ users')).toBeInTheDocument();
    expect(screen.getByText('p95 120ms')).toBeInTheDocument();
  });

  it('omits rows for absent optional fields (honest data)', () => {
    renderCard(
      makeProject({
        link: null,
        year: undefined,
        role: undefined,
        metrics: undefined,
        techIcons: [],
        image: '',
        description: { en: '', ru: '' },
        featured: false,
      })
    );
    expandCard();

    expect(screen.queryByText('projectFieldLink')).toBeNull();
    expect(screen.queryByText('projectFieldYear')).toBeNull();
    expect(screen.queryByText('projectFieldRole')).toBeNull();
    expect(screen.queryByText('projectFieldTechIcons')).toBeNull();
    expect(screen.queryByText('projectFieldMetrics')).toBeNull();
    expect(screen.queryByText('projectFieldImage')).toBeNull();
    expect(screen.queryByText('projectFieldDescription')).toBeNull();
    expect(screen.queryByText('projectFieldFeatured')).toBeNull();
    // Core fields survive the empty fixture.
    expect(screen.getByText('projectFieldTitle')).toBeInTheDocument();
    expect(screen.getByText('projectFieldStatus')).toBeInTheDocument();
  });

  it('renders only the non-empty locale line of the description', () => {
    renderCard(makeProject({ description: { en: 'Only english', ru: '' } }));
    expandCard();

    expect(screen.getByText('EN: Only english')).toBeInTheDocument();
    // Anchored to THIS fixture's ru string: the role row also carries a
    // `RU: …` line (Тимлид) — a bare /^RU:/ would match it too.
    expect(screen.queryByText(/^RU: Интернет/)).toBeNull();
  });

  // ---- data-testid contract (page-test harness) ----

  it('accepts a root test id pass-through', () => {
    renderCard(PROJECT, { 'data-testid': 'my-root' });

    expect(screen.getByTestId('my-root')).toBeInTheDocument();
  });
});

// ---- rev.3 (mywork-field-actions): per-row actions in the detail table ----

describe('ProjectCard field actions (rev.3)', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  beforeEach(() => {
    updateCalls.length = 0;
    requestState.error = null;
    addToastMock.mockClear();
    consoleError.mockClear();
  });

  const actionsCell = (rowKey: string) =>
    document.querySelector(`[data-testid="project-field-actions-p1-${rowKey}"]`);

  const metricActionsCell = (index: number) =>
    document.querySelector(`[data-testid="project-metric-actions-p1-${index}"]`);

  const clearButton = (rowKey: string) =>
    within(actionsCell(rowKey) as HTMLElement).getByRole('button', {
      name: 'adminMyWorkClearField',
    });

  const lastBody = (): Record<string, unknown> => {
    const call = updateCalls[updateCalls.length - 1];
    return call?.body ?? {};
  };

  it('scalar rows carry a Pencil wired to onEditField with the row key', () => {
    const onEditField = vi.fn();
    renderCard(PROJECT, { onEditField });
    expandCard();

    const cell = actionsCell('title');
    expect(cell).not.toBeNull();
    const pencil = within(cell as HTMLElement).getByRole('button', {
      name: 'adminMyWorkEditFieldTitle:projectFieldTitle',
    });
    fireEvent.click(pencil);
    expect(onEditField).toHaveBeenCalledWith(PROJECT, 'title');

    const yearCell = actionsCell('year');
    expect(yearCell).not.toBeNull();
    fireEvent.click(
      within(yearCell as HTMLElement).getByRole('button', {
        name: 'adminMyWorkEditFieldTitle:projectFieldYear',
      })
    );
    expect(onEditField).toHaveBeenCalledWith(PROJECT, 'year');
  });

  // ---- rev.4 (every-row clear): the R-B1 image exception is GONE —
  // '' is now a contract value, so the image row carries Pencil + Trash2. ----

  it('the image row NOW carries a Pencil and clear (rev.4 — R-B1 reversed)', () => {
    const onEditField = vi.fn();
    renderCard(PROJECT, { onEditField });
    expandCard();

    const cell = actionsCell('image');
    expect(cell).not.toBeNull();
    const pencil = within(cell as HTMLElement).getByRole('button', {
      name: 'adminMyWorkEditFieldTitle:projectFieldImage',
    });
    fireEvent.click(pencil);
    expect(onEditField).toHaveBeenCalledWith(PROJECT, 'image');
    expect(
      within(cell as HTMLElement).getByRole('button', { name: 'adminMyWorkClearField' })
    ).toBeInTheDocument();
  });

  it('clear (Trash2) appears on EVERY scalar row (rev.4)', () => {
    renderCard();
    expandCard();

    for (const rowKey of [
      'title',
      'category',
      'status',
      'featured',
      'year',
      'link',
      'description',
      'role',
      'techIcons',
      'image',
    ]) {
      const cell = actionsCell(rowKey);
      expect(cell).not.toBeNull();
      expect(
        within(cell as HTMLElement).getByRole('button', { name: 'adminMyWorkClearField' })
      ).toBeInTheDocument();
    }
  });

  it('clearing title initiates updateProject with { title: "" } and the id in the arg (§4.2)', async () => {
    renderCard();
    expandCard();

    fireEvent.click(clearButton('title'));

    await waitFor(() => expect(updateCalls).toHaveLength(1));
    expect(updateCalls[0]).toEqual({ id: 'p1', body: { title: '' } });
    expect(updateCalls[0]?.body).not.toHaveProperty('id');
  });

  it('clearing category sends the key present with an undefined value', async () => {
    renderCard();
    expandCard();

    fireEvent.click(clearButton('category'));

    await waitFor(() => expect(updateCalls).toHaveLength(1));
    const body = lastBody();
    expect(Object.keys(body)).toEqual(['category']);
    expect(body).toHaveProperty('category', undefined);
  });

  // sanitizeProjectUpdateDto (model/lib/projectRequests.ts) DELETES an empty
  // image before the request — the body is `{}`, not `{ image: '' }`.
  it('clearing image omits the empty image from the request body (sanitizer)', async () => {
    renderCard();
    expandCard();

    fireEvent.click(clearButton('image'));

    await waitFor(() => expect(updateCalls).toHaveLength(1));
    const body = lastBody();
    expect(body).not.toHaveProperty('image');
    expect(Object.keys(body)).toHaveLength(0);
  });

  it('clearing description empties both locales; techIcons sends []', async () => {
    renderCard();
    expandCard();

    fireEvent.click(clearButton('description'));
    await waitFor(() => expect(updateCalls).toHaveLength(1));
    expect(lastBody()).toEqual({ description: { en: '', ru: '' } });

    fireEvent.click(clearButton('techIcons'));
    await waitFor(() => expect(updateCalls).toHaveLength(2));
    expect(lastBody()).toEqual({ techIcons: [] });
  });

  it('honest-data: cleared title/category/status rows vanish from the table', () => {
    renderCard({ ...PROJECT, title: '', category: undefined, status: undefined });
    expandCard('');

    expect(screen.queryByText('projectFieldTitle')).toBeNull();
    expect(screen.queryByText('projectFieldCategory')).toBeNull();
    expect(screen.queryByText('projectFieldStatus')).toBeNull();
    // The rest of the rows survive.
    expect(screen.getByText('projectFieldYear')).toBeInTheDocument();
  });

  it('header status badge is omitted when status is cleared', () => {
    renderCard(makeProject({ status: undefined }));
    expandCard();

    expect(within(screen.getByRole('heading', { level: 3 })).queryByText('completed')).toBeNull();
  });

  it('clearing link initiates updateProject with { link: null }', async () => {
    renderCard();
    expandCard();

    fireEvent.click(clearButton('link'));

    await waitFor(() => expect(updateCalls).toHaveLength(1));
    expect(updateCalls[0]).toEqual({ id: 'p1', body: { link: null } });
  });

  it('RFC 7807 failure: alert + error toast + console log with x-request-id (§4.2)', async () => {
    requestState.error = problemError('req-card-1');
    renderCard();
    expandCard();

    fireEvent.click(clearButton('year'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Conflict: Project was changed elsewhere (409)'
    );
    await waitFor(() =>
      expect(addToastMock).toHaveBeenCalledWith({
        message: 'projectSaveError',
        type: 'error',
      })
    );
    // Request id carves the server-side correlation trail.
    expect(consoleError).toHaveBeenCalledWith('[AdminMyWork] project row update failed', {
      status: 409,
      requestId: 'req-card-1',
    });
  });

  it('metric rows: up/down disabled at the edges', () => {
    renderCard();
    expandCard();

    const first = metricActionsCell(0) as HTMLElement;
    const second = metricActionsCell(1) as HTMLElement;
    expect(within(first).getByRole('button', { name: 'adminMyWorkMetricUp' })).toBeDisabled();
    expect(within(first).getByRole('button', { name: 'adminMyWorkMetricDown' })).toBeEnabled();
    expect(within(second).getByRole('button', { name: 'adminMyWorkMetricDown' })).toBeDisabled();
  });

  it('metric pencil opens the field modal with the indexed key', () => {
    const onEditField = vi.fn();
    renderCard(PROJECT, { onEditField });
    expandCard();

    fireEvent.click(
      within(metricActionsCell(1) as HTMLElement).getByRole('button', {
        name: 'adminMyWorkEditFieldTitle:projectFieldMetrics',
      })
    );
    expect(onEditField).toHaveBeenCalledWith(PROJECT, 'metric-1');
  });

  it('move metric down swaps entries before dispatching the patch', async () => {
    renderCard();
    expandCard();

    fireEvent.click(
      within(metricActionsCell(0) as HTMLElement).getByRole('button', {
        name: 'adminMyWorkMetricDown',
      })
    );

    await waitFor(() => expect(updateCalls).toHaveLength(1));
    expect(updateCalls[0]).toEqual({ id: 'p1', body: { metrics: ['p95 120ms', '1M+ users'] } });
  });

  it('remove metric drops the entry', async () => {
    renderCard();
    expandCard();

    fireEvent.click(
      within(metricActionsCell(0) as HTMLElement).getByRole('button', {
        name: 'adminMyWorkRemoveMetric',
      })
    );

    await waitFor(() => expect(updateCalls).toHaveLength(1));
    expect(updateCalls[0]).toEqual({ id: 'p1', body: { metrics: ['p95 120ms'] } });
  });

  it('removing the LAST metric sends metrics: undefined (rev.4 — metrics is optional)', async () => {
    renderCard({ ...PROJECT, metrics: ['Only'] });
    expandCard();

    fireEvent.click(
      within(metricActionsCell(0) as HTMLElement).getByRole('button', {
        name: 'adminMyWorkRemoveMetric',
      })
    );

    await waitFor(() => expect(updateCalls).toHaveLength(1));
    const body = lastBody();
    expect(Object.keys(body)).toEqual(['metrics']);
    expect(body).toHaveProperty('metrics', undefined);
  });

  it('renders safe https links as anchors', () => {
    renderCard();
    expandCard();

    const link = screen.getByRole('link', { name: /shop\.example/ });
    expect(link).toHaveAttribute('href', 'https://shop.example');
  });

  it('never renders an anchor for an unsafe javascript: link (safe-link contract)', () => {
    // Built at runtime so the linter's no-script-url rule does not fire on a
    // fixture string (same pattern as adapters.test.ts).
    const scriptUrl = ['javascript', 'alert(1)'].join(':');
    renderCard(makeProject({ link: scriptUrl }));
    expandCard();

    expect(screen.queryByRole('link')).toBeNull();
    // The raw value still renders as plain text (honest data).
    expect(screen.getByText(scriptUrl)).toBeInTheDocument();
  });

  it('previews a media key through mediaUrl in the image row', () => {
    const key = '123e4567-e89b-12d3-a456-426614174000.webp';
    renderCard(makeProject({ image: key }));
    expandCard();

    const expected = `${MEDIA_BASE}/${key}`;
    const img = document.querySelector<HTMLImageElement>(`img[src="${expected}"]`);
    expect(img).not.toBeNull();
    expect(screen.getByText(key)).toBeInTheDocument();
  });
});
