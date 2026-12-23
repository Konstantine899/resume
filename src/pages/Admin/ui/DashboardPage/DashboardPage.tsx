// ============================================
// DashboardPage — first admin page
// ============================================
//
// Derives metrics client-side from the public read models: all projects
// (myWork), every skill technology (adminSkills) and the Nav sections count.
// Loading / error / partial states follow the query status so zeros never
// flash before data arrives and background refetches keep the cached counts.

import { buildAdminMetrics, StatCard } from '@/features/AdminDashboard';
// Deep imports, NOT the barrels (resume-lazy-rhf-chunk): both admin feature
// barrels expose RHF editor forms and must stay lazy-only.
import { selectAllProjects } from '@/features/AdminMyWork/model/selectors/selectors';
import { selectAllSkillsData } from '@/features/AdminSkills/model/selectors/selectors';
import { apiSlice, PUBLIC_QUERY_SUBSCRIPTION_OPTIONS } from '@/shared/api';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { Button } from '@/shared/ui/Button';
import { CardGrid } from '@/shared/ui/Card';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Heading } from '@/shared/ui/Heading';
import { Paragraph } from '@/shared/ui/Paragraph';
import { NAV_ITEMS } from '@/widgets/Nav';
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import React, { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import styles from './DashboardPage.module.scss';

type DashboardQueryState = { status?: string; data?: unknown };

type ApiRootState = Parameters<ReturnType<typeof apiSlice.endpoints.getProjects.select>>[0];

// Endpoint selectors are created ONCE at module scope and passed to
// `useSelector` as stable references (same pattern as HomePage).
const selectProjectsQuery: (state: ApiRootState) => DashboardQueryState =
  apiSlice.endpoints.getProjects.select();

const selectSkillsQuery: (state: ApiRootState) => DashboardQueryState =
  apiSlice.endpoints.getSkills.select();

const isQueryLoaded = (query: DashboardQueryState, hasSliceData: boolean): boolean =>
  query.status === 'fulfilled' || query.data !== undefined || hasSliceData;

export const DashboardPage: React.FC = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch<ThunkDispatch<unknown, unknown, UnknownAction>>();

  const allProjects = useSelector(selectAllProjects);
  const allSkills = useSelector(selectAllSkillsData);
  const projectsQuery = useSelector(selectProjectsQuery);
  const skillsQuery = useSelector(selectSkillsQuery);

  const projectsLoaded = isQueryLoaded(projectsQuery, allProjects.length > 0);
  const skillsLoaded = isQueryLoaded(skillsQuery, allSkills.length > 0);
  const projectsFailed = projectsQuery.status === 'rejected' && !projectsLoaded;
  const skillsFailed = skillsQuery.status === 'rejected' && !skillsLoaded;
  const hasLoadedData = projectsLoaded || skillsLoaded;
  const hasFailure = projectsFailed || skillsFailed;

  const handleRetry = useCallback(() => {
    void dispatch(
      apiSlice.endpoints.getProjects.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
    void dispatch(
      apiSlice.endpoints.getSkills.initiate(undefined, {
        forceRefetch: true,
        subscriptionOptions: PUBLIC_QUERY_SUBSCRIPTION_OPTIONS,
      })
    );
  }, [dispatch]);

  const retryAction = (
    <Button
      type="button"
      variant="primary"
      onClick={handleRetry}
      data-testid="admin-dashboard-retry"
    >
      {t('adminDashboardRetry')}
    </Button>
  );

  const errorState = (
    <div data-testid="admin-dashboard-error" role="alert">
      <EmptyState title={t('adminDashboardLoadError')} action={retryAction} />
    </div>
  );

  const metrics = buildAdminMetrics({
    projects: projectsLoaded ? allProjects : null,
    skills: skillsLoaded ? allSkills : null,
    sections: NAV_ITEMS.length,
  });

  return (
    <div className={styles.dashboard} data-testid="admin-dashboard">
      <Heading level={1}>{t('adminNavDashboard')}</Heading>
      {!hasLoadedData && hasFailure ? (
        errorState
      ) : !hasLoadedData ? (
        <Paragraph data-testid="admin-dashboard-loading">{t('adminDashboardLoading')}</Paragraph>
      ) : (
        <>
          {hasFailure ? errorState : null}
          <CardGrid>
            {metrics.map((metric) => (
              <StatCard key={metric.id} metric={metric} />
            ))}
          </CardGrid>
        </>
      )}
    </div>
  );
};

DashboardPage.displayName = 'DashboardPage';
