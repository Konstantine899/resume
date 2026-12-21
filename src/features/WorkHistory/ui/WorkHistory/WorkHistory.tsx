'use client';

import { Job, JOBS, sortJobsByDate, toSafeCompanyUrl } from '@/entities/Job';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { AnimatedSection } from '@/shared/ui/AnimatedSection';
import { Button } from '@/shared/ui/Button';
import { WorkHistoryCard } from '@/shared/ui/Card';
import { Container } from '@/shared/ui/Container';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Heading } from '@/shared/ui/Heading';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Section } from '@/shared/ui/Section';
import { Skeleton } from '@/shared/ui/Skeleton';
import React, { memo } from 'react';
import type { WorkHistoryProps } from '../../model/types/types';
import styles from './WorkHistory.module.scss';

/**
 * WorkHistory Feature Component
 *
 * Displays work experience timeline with gradient container.
 * Pixel-perfect match to original Tailwind design.
 * Follows FSD architecture - features layer.
 *
 * E2 §4.4 (Design C): store-free — HomePage feeds the getJobs read model and
 * query status through props. A bare render (neither content nor status)
 * falls back to the seed via nullish `??`; an explicit [] reaches the empty
 * state, never the seed. First load only (`pending` + no data) shows skeleton
 * rows; rejected without data shows an error placeholder with retry;
 * fulfilled/uninitialized without data shows the empty placeholder; the
 * section always renders. Loaded data keeps rendering even during a background
 * refetch or rejection.
 */
const WorkHistoryInner: React.FC<WorkHistoryProps> = ({
  className = '',
  content,
  status,
  onRetry,
  'data-testid': testId = 'work-history',
}) => {
  const { t, language } = useLanguage();

  const usesSeed = content === undefined && status === undefined;
  // WU-4: content ?? seed — nullish, never length-based (resume-shared-key-splitbrain).
  const jobs = usesSeed ? sortJobsByDate(JOBS) : (content ?? []);

  const isFirstLoad = status === 'pending' && jobs.length === 0;
  // A rejected query without data shows an error placeholder with retry; an
  // explicit [] without status (bare content prop) still shows empty state.
  const isError = status === 'rejected' && jobs.length === 0;

  // Get description based on current language
  const getDescription = (job: Job): string[] => {
    const lang = language === 'ru' ? 'ru' : 'en';
    return job.description[lang] || job.description.en || [];
  };

  // Position title is localized on the entity — no render-time translation.
  const getPosition = (job: Job): string =>
    (language === 'ru' ? job.position.ru : job.position.en) || job.position.en;

  return (
    <Section
      size="lg"
      id="experience"
      className={classNames(styles.workHistory, className)}
      data-testid={testId}
    >
      <Container size="lg" padding="lg" className={styles.gradientContainer}>
        <AnimatedSection animation="fadeUp">
          <Heading level={2} size="4xl" theme="inverted" align="center">
            {t(`workHistory`)}
          </Heading>
        </AnimatedSection>

        <div className={styles.timeline}>
          {isFirstLoad ? (
            <div
              data-testid="work-history-skeleton"
              aria-busy="true"
              aria-label={t('workHistoryLoading')}
            >
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} variant="rounded" width="100%" height={140} />
              ))}
            </div>
          ) : isError ? (
            <div data-testid="work-history-error">
              <EmptyState
                title={t('workHistoryLoadError')}
                action={
                  <Button type="button" variant="outline" onClick={() => onRetry?.()}>
                    {t('workHistoryRetry')}
                  </Button>
                }
              />
            </div>
          ) : jobs.length === 0 ? (
            // Empty state (WU-4, i18n R-7: no hardcoded copy)
            <Paragraph theme="muted" align="center">
              {t('workHistoryEmpty')}
            </Paragraph>
          ) : (
            jobs.map((job: Job, index: number) => (
              <AnimatedSection key={job.id} animation="fadeUp" delay={index * 150}>
                <WorkHistoryCard
                  title={getPosition(job)}
                  company={job.company}
                  companyUrl={toSafeCompanyUrl(job.companyUrl) ?? undefined}
                  period={job.period}
                  periodBadge={job.current ? t(`present`) : undefined}
                  location={job.location}
                  achievements={getDescription(job)}
                  techStack={job.technologies}
                />
              </AnimatedSection>
            ))
          )}
        </div>
      </Container>
    </Section>
  );
};

// WorkHistory CRUD WU-4: memoized at the section level (plan §9) so parent
// re-renders with an unchanged jobs list skip the whole timeline.
export const WorkHistory = memo(WorkHistoryInner);

WorkHistory.displayName = 'WorkHistory';
export default WorkHistory;
