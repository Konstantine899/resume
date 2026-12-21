// ============================================
// Home Page
// ============================================
// Stack badges WU-3 (Design C): pages reads the Technology catalog — the
// About vitrina resolves `name ?? key` from the prop (SPEC E-3).
import { selectAllTechnologies } from '@/entities/Technology';
import { selectAboutContent } from '@/features/AdminAbout/model/selectors/selectors';
// Deep import, NOT the AdminContact barrel (resume-lazy-rhf-chunk): the
// barrel exports the RHF editor form and must stay lazy-only.
import { selectContactContent } from '@/features/AdminContact/model/selectors/selectors';
// WorkHistory CRUD WU-4: same Design C pattern — pages reads the adminJobs
// slice, WorkHistory stays store-free and receives the sorted list as a prop.
import { selectSortedJobs } from '@/features/AdminJobs/model/selectors/selectors';
// Projects CRUD WU-3: deep import for the same lazy-barrel reason — the
// AdminMyWork barrel exports the RHF editor form.
import { selectAllProjects } from '@/features/AdminMyWork/model/selectors/selectors';
// Skills CRUD WU-4: deep import, pages is the only layer that reads the
// adminSkills slice — the vitrina stays store-free (Design C / R-5).
import { selectSkillsData } from '@/features/AdminSkills/model/selectors/selectors';
import { apiSlice, PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from '@/shared/api';
import { About, type AboutStatus } from '@/features/About';
import { Contact, type ContactStatus } from '@/features/Contact';
import { MyWork, type MyWorkStatus } from '@/features/MyWork';
import { Skills, type SkillsStatus } from '@/features/Skills';
import { WorkHistory, type WorkHistoryStatus } from '@/features/WorkHistory';
import { Nav } from '@/widgets/Nav';
import { Link } from '@/shared/ui/Link';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useCallback, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import styles from './HomePage.module.scss';

type AboutQueryState = { status?: string; error?: unknown };
type ProjectsQueryState = { status?: string; error?: unknown };
type JobsQueryState = { status?: string; error?: unknown };
type ContactQueryState = { status?: string; error?: unknown };
type SkillsQueryState = { status?: string };

type ApiRootState = Parameters<ReturnType<typeof apiSlice.endpoints.getProjects.select>>[0];

// Endpoint selectors are created ONCE at module scope and passed to
// `useSelector` as stable references: every `.select()` call builds a NEW
// memoized selector instance, so calling it lazily inside a wrapper would
// hand react-redux a fresh identity and re-trigger the dev warning
// "Selector unknown returned a different result when called with the same
// parameters" (the returned object is re-created on each store read).
const selectAboutQuery: (state: ApiRootState) => AboutQueryState =
  apiSlice.endpoints.getPublicAbout.select();

const selectProjectsQuery: (state: ApiRootState) => ProjectsQueryState =
  apiSlice.endpoints.getProjects.select();

const selectJobsQuery: (state: ApiRootState) => JobsQueryState =
  apiSlice.endpoints.getJobs.select();

const selectContactQuery: (state: ApiRootState) => ContactQueryState =
  apiSlice.endpoints.getContactContent.select();

// E2 §6: the getSkills query state drives Skills skeleton/error/empty states.
const selectSkillsQuery: (state: ApiRootState) => SkillsQueryState =
  apiSlice.endpoints.getSkills.select();

const toAboutStatus = (status: string | undefined): AboutStatus | undefined =>
  status === 'uninitialized' ||
  status === 'pending' ||
  status === 'fulfilled' ||
  status === 'rejected'
    ? status
    : undefined;

const toMyWorkStatus = (status: string | undefined): MyWorkStatus | undefined =>
  status === 'uninitialized' ||
  status === 'pending' ||
  status === 'fulfilled' ||
  status === 'rejected'
    ? status
    : undefined;

const toWorkHistoryStatus = (status: string | undefined): WorkHistoryStatus | undefined =>
  status === 'uninitialized' ||
  status === 'pending' ||
  status === 'fulfilled' ||
  status === 'rejected'
    ? status
    : undefined;

const toContactStatus = (status: string | undefined): ContactStatus | undefined =>
  status === 'uninitialized' ||
  status === 'pending' ||
  status === 'fulfilled' ||
  status === 'rejected'
    ? status
    : undefined;

const toSkillsStatus = (status: string | undefined): SkillsStatus | undefined =>
  status === 'uninitialized' ||
  status === 'pending' ||
  status === 'fulfilled' ||
  status === 'rejected'
    ? status
    : undefined;

/**
 * Home Page Component
 * Composes all widgets and features following FSD architecture.
 */
export const HomePage: React.FC = () => {
  // WU-2 read-path (Design C): pages is the ONLY layer that reads the
  // AboutContent/ContactContent slices — the vitrinas receive them as
  // props and keep their store-free fallback (bare tests render without
  // a Provider).
  const aboutContent = useSelector(selectAboutContent);
  // E2 §6: the getPublicAbout query state drives skeleton/error/empty states.
  const aboutQuery = useSelector(selectAboutQuery);
  const aboutStatus = toAboutStatus(aboutQuery.status);
  const loggedAboutErrorRef = useRef<{ error: unknown } | null>(null);
  useEffect(() => {
    if (aboutStatus !== 'rejected' || aboutContent !== null) return;
    if (
      loggedAboutErrorRef.current !== null &&
      loggedAboutErrorRef.current.error === aboutQuery.error
    ) {
      return;
    }
    loggedAboutErrorRef.current = { error: aboutQuery.error };
    // eslint-disable-next-line no-console
    console.error('[home] About content failed to load', aboutQuery.error);
  }, [aboutStatus, aboutContent, aboutQuery.error]);
  const contactContent = useSelector(selectContactContent);
  // MyWork pagination (spec src/features/MyWork, owner 2026-10-08): pages
  // reads the read model, MyWork stays store-free and receives ALL projects.
  const allProjects = useSelector(selectAllProjects);
  // E2 §4.2: the endpoint query state drives loading/error/retry.
  const projectsQuery = useSelector(selectProjectsQuery);
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();
  const handleProjectsRetry = useCallback(() => {
    void dispatch(
      apiSlice.endpoints.getProjects.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
  }, [dispatch]);
  const handleAboutRetry = useCallback(() => {
    void dispatch(
      apiSlice.endpoints.getPublicAbout.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
  }, [dispatch]);
  // Server-backed (E2 §4.3): pages reads the adminSkills slice populated by
  // `getSkills`; `Skills` falls back to the entity seed only when neither
  // `content` nor `status` is passed (bare/Storybook consumers). HomePage
  // always passes both, so the seed never reaches production.
  const skillsContent = useSelector(selectSkillsData);
  // E2 §6: query state for the Skills skeleton/error/empty states.
  const skillsQuery = useSelector(selectSkillsQuery);
  const handleSkillsRetry = useCallback(() => {
    void dispatch(
      apiSlice.endpoints.getSkills.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
  }, [dispatch]);
  // E2 §4.4: the getJobs endpoint query state drives skeleton/error/empty states.
  const jobsContent = useSelector(selectSortedJobs);
  const jobsQuery = useSelector(selectJobsQuery);
  const handleJobsRetry = useCallback(() => {
    void dispatch(
      apiSlice.endpoints.getJobs.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
  }, [dispatch]);
  // E2 §4.5: the getContactContent query state drives loading/error/retry.
  const contactQuery = useSelector(selectContactQuery);
  const handleContactRetry = useCallback(() => {
    void dispatch(
      apiSlice.endpoints.getContactContent.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
  }, [dispatch]);
  // Stack badges WU-3 (Design C): the vitrina stays store-free and receives
  // the catalog as a prop, exactly like every other content field.
  const technologies = useSelector(selectAllTechnologies);

  return (
    <>
      {/* Skip link for accessibility — R6: the single skip link lives here,
          as the first focusable element. Nav must not add a second one. */}
      <Link
        href="#main-content"
        unstyled
        variant="ghost"
        underline="never"
        className={styles.skipToMain}
      >
        Skip to main content
      </Link>

      {/* Sticky top navigation (issue #138). Rendered outside .homePage so it
          stays a full-width top bar and keeps its own stacking context. It is
          in normal flow (position: sticky), so main content starts below it —
          no spacer offset is needed (the old Sidebar desktopSpacer is gone). */}
      <Nav />

      <div className={styles.homePage}>
        {/* Main Content — recruiter-audit order: About → Skills → featured
            Work → Experience → Contact. About leads with the value
            proposition, Skills follows with the craft proof. NAV_ITEMS uses
            the same order (the standalone "home" anchor was dropped, so nav
            anchors and render order are one list, not two). */}
        <main id="main-content" className={styles.mainContent}>
          <About
            content={aboutContent}
            status={aboutStatus}
            technologies={technologies}
            onRetry={handleAboutRetry}
          />
          <Skills
            content={skillsContent}
            status={toSkillsStatus(skillsQuery.status)}
            onRetry={handleSkillsRetry}
          />
          <MyWork
            content={allProjects}
            status={toMyWorkStatus(projectsQuery.status)}
            technologies={technologies}
            onRetry={handleProjectsRetry}
          />
          <WorkHistory
            content={jobsContent}
            status={toWorkHistoryStatus(jobsQuery.status)}
            onRetry={handleJobsRetry}
          />
          <Contact
            content={contactContent}
            status={toContactStatus(contactQuery.status)}
            onRetry={handleContactRetry}
          />
        </main>
      </div>
    </>
  );
};

HomePage.displayName = 'HomePage';
export default HomePage;
