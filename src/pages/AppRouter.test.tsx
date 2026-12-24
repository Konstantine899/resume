import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { StoreProvider } from '@/app/providers';
import { PROJECTS } from '@/entities/Project';
import { SKILLS_DATA } from '@/entities/Skill';
import { storeReducers } from '@/storeReducers';
import { apiSlice } from '@/shared/api';
import { NAV_ITEMS } from '@/widgets/Nav';
import { AppRouter } from './AppRouter';
import { routerConfig } from './routerConfig';

// Heavy composed features/widgets are out of scope for this routing test —
// we exercise route wiring, anchor survival and the admin dashboard only.
// Contact is stubbed WITH its section id so the hash target exists in DOM.
vi.mock('@/features/About', () => ({ About: () => null }));
vi.mock('@/features/Contact', () => ({ Contact: () => <section id="contact" /> }));
vi.mock('@/features/MyWork', () => ({ MyWork: () => null }));
vi.mock('@/features/Skills', () => ({ Skills: () => null }));
vi.mock('@/features/WorkHistory', () => ({ WorkHistory: () => null }));
// Provider-dependent right-side switches — same null-mock style as HomePage.test.
vi.mock('@/features/LanguageSwitch', () => ({ LanguageSwitch: () => null }));
vi.mock('@/features/ThemeSwitch', () => ({ ThemeSwitch: () => null }));

// The dashboard route reads Redux — every render goes through the real
// reducer map (src/storeReducers), the same shape App.tsx injects.
const renderAt = (
  initialEntry: string,
  preloadedState?: Parameters<typeof configureStore>[0]['preloadedState']
) => {
  const store = configureStore({
    reducer: storeReducers,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(apiSlice.middleware),
    preloadedState,
  });
  const router = createMemoryRouter(routerConfig, { initialEntries: [initialEntry] });
  render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  );
  return router;
};

describe('AppRouter', () => {
  it('renders the showcase at /', () => {
    renderAt('/');

    // The showcase owns its skip link — proof HomePage is the /-route component.
    expect(screen.getByRole('link', { name: /skip to main content/i })).toBeInTheDocument();
    // Nav section anchors survive the router (decision §8.3-B: anchors kept).
    expect(screen.getByRole('link', { name: /contact/i })).toHaveAttribute('href', '#contact');
  });

  it('keeps hash anchors working at / (#contact targets the Contact section)', () => {
    const router = renderAt('/#contact');

    // Router does not swallow the hash: pathname stays / and hash is preserved.
    expect(router.state.location.pathname).toBe('/');
    expect(router.state.location.hash).toBe('#contact');
    // Native jump target exists in the DOM (browser handles the scroll).
    expect(document.getElementById('contact')).not.toBeNull();
    // The showcase still rendered — the hash did not navigate away from /.
    expect(screen.getByRole('link', { name: /skip to main content/i })).toBeInTheDocument();
  });

  it('mounts /admin behind a lazy boundary (no admin page chunk on /)', () => {
    // Config-level guarantee that vite code-splits the admin area: the route
    // exposes only `lazy`, never a statically imported Component — visiting
    // `/` must not pull the admin page module into the main bundle (WU-2).
    const adminRoute = routerConfig.find((route) => route.path === '/admin');

    expect(adminRoute?.lazy).toBeTypeOf('function');
    expect(adminRoute?.Component).toBeUndefined();
    // WU-3: the lazy parent is the layout shell; all children (dashboard,
    // settings, about, contact, mywork, skills, jobs, technologies, contact
    // messages and import) are lazy too so no admin page reaches the showcase
    // bundle.
    expect(adminRoute?.children).toHaveLength(10);
    expect(adminRoute?.children?.every((child) => child.lazy)).toBe(true);
    // Deep /admin loads hydrate asynchronously — the route carries a fallback
    // so React Router 8 doesn't warn about a missing HydrateFallback.
    expect(adminRoute?.hydrateFallbackElement).toBeDefined();
  });

  it('renders the admin dashboard at /admin', async () => {
    renderAt('/admin', {
      auth: { user: { id: '1', email: 'admin@example.com', role: 'admin' } },
      myWork: PROJECTS,
      adminSkills: SKILLS_DATA,
    } as never);

    // Lazy route: the module resolves asynchronously on navigation (WU-4).
    expect(
      await screen.findByRole('heading', { level: 1, name: /dashboard/i })
    ).toBeInTheDocument();
    // Derived metrics read the loaded read models through the real store.
    const dashboard = screen.getByTestId('admin-dashboard');
    const metricValue = (label: string): string | null | undefined =>
      within(dashboard).getByText(label).parentElement?.querySelectorAll('p')[1]?.textContent;
    const skillsTotal = SKILLS_DATA.reduce(
      (sum, category) => sum + category.technologies.length,
      0
    );
    expect(metricValue('Projects')).toBe(String(PROJECTS.length));
    expect(metricValue('Skills')).toBe(String(skillsTotal));
    expect(metricValue('Sections')).toBe(String(NAV_ITEMS.length));
    // Admin route replaces the showcase — no showcase chrome leaks in.
    expect(screen.queryByRole('link', { name: /skip to main content/i })).not.toBeInTheDocument();
    // WU-3: the /admin render goes through the layout shell (header back link).
    expect(screen.getByTestId('admin-back-to-site')).toHaveAttribute('href', '/');
    expect(screen.getByTestId('admin-sidebar')).toBeInTheDocument();
  });

  it('lazy-loads the legacy import page at /admin/import', async () => {
    renderAt('/admin/import', {
      auth: { user: { id: '1', email: 'admin@example.com', role: 'admin' } },
    } as never);

    expect(
      await screen.findByRole('heading', { level: 1, name: /import legacy content/i })
    ).toBeInTheDocument();
    expect(screen.getByTestId('admin-import-page')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Import' })).toHaveAttribute('href', '/admin/import');
  });

  it('redirects unknown paths to /', async () => {
    const router = renderAt('/definitely-missing');

    expect(await screen.findByRole('link', { name: /skip to main content/i })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('renders through the AppRouter component (browser-history router)', () => {
    // HomePage reads the AboutContent slice (WU-2) — same store shape as
    // the renderAt() helper above, so this path needs the Provider too.
    render(
      <StoreProvider reducers={storeReducers}>
        <AppRouter />
      </StoreProvider>
    );

    expect(screen.getByRole('link', { name: /skip to main content/i })).toBeInTheDocument();
  });
});
