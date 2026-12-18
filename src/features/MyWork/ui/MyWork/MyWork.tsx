// ============================================
// MyWork Feature
// ============================================

import { PROJECTS } from '@/entities/Project';
import { resolveTechIcons } from '@/entities/Technology';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { mediaUrl } from '@/shared/lib/media';
import { AnimatedSection } from '@/shared/ui/AnimatedSection';
import { Button } from '@/shared/ui/Button';
import { CardGrid, ProjectCard } from '@/shared/ui/Card';
import { Container } from '@/shared/ui/Container';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Heading } from '@/shared/ui/Heading';
import { Pagination } from '@/shared/ui/Pagination';
import { PageSizeGroup } from '@/shared/ui/PageSizeGroup';
import { Section } from '@/shared/ui/Section';
import { Skeleton } from '@/shared/ui/Skeleton';
import React, { useState } from 'react';
import type { MyWorkProps } from '../../model/types/types';
import styles from './MyWork.module.scss';

// Owner decision (2026-10-08): fixed page sizes for the vitrina window
// (spec src/features/MyWork). Owner revision (2026-10-09): sizes are
// 5 / 10 / 20 (50 replaced — the selector sits above the grid, right-aligned).
// WU-5d (2026-10-10): the control itself migrated to the kit PageSizeGroup —
// the directive is «size group lives in the table kit» (plan A5-bis).
const PAGE_SIZES = [5, 10, 20] as const;

export const MyWork: React.FC<MyWorkProps> = ({
  className = '',
  content,
  status,
  technologies,
  onRetry,
  onProjectClick,
  'data-testid': testId = 'my-work',
}) => {
  const { t, language } = useLanguage();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Bare renders (tests / Storybook) without `content` or `status` keep the
  // seed fallback. Any explicit state (HomePage passes both) never falls
  // back to the seed: [] is a real empty state and rejected is an error.
  const usesSeed = content === undefined && status === undefined;
  const projects = usesSeed ? PROJECTS : (content ?? []);

  // E2 §4.2 states: first-load skeleton only when nothing is loaded yet;
  // background refetch keeps the already loaded cards. A rejected refetch
  // with loaded data keeps that data; only an empty result shows the error.
  const isFirstLoad = status === 'pending' && projects.length === 0;
  const isError = status === 'rejected' && projects.length === 0;
  const showContent = !isFirstLoad && !isError;

  const totalPages = Math.ceil(projects.length / pageSize);
  // Container-owned clamp (Pagination pilot rule): a shrinking list derives
  // back into range during render — no setState-in-effect (react-hooks v7).
  const safePage = Math.min(page, Math.max(totalPages, 1));
  const windowRows = projects.slice((safePage - 1) * pageSize, safePage * pageSize);
  // Owner directive (2026-10-09): the size group and the pagination must
  // never disappear on interaction — a size that fits everything on one page
  // would otherwise strand the user with no way back. Only an empty list
  // (empty state) hides them.
  const showControls = showContent && projects.length > 0;

  const handleProjectClick = (projectId: string) => {
    onProjectClick?.(projectId);
  };

  const handlePageSize = (size: number) => {
    setPageSize(size);
    setPage(1);
  };

  // Owner directive (2026-10-09): a page switch returns the viewport to the
  // section top — same behavior as clicking the Nav `#work` anchor. That
  // anchor is a native jump (html `scroll-behavior: smooth` +
  // `scroll-padding/scroll-margin` offsets, see HomePage.module.scss), so
  // `behavior` is intentionally omitted here: the default follows the CSS
  // and stays prefers-reduced-motion aware.
  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    document.getElementById('work')?.scrollIntoView({ block: 'start' });
  };

  return (
    <Section size="xl" id="work" className={className} data-testid={testId}>
      <Container size="lg" padding="lg">
        <AnimatedSection animation="fadeUp">
          <Heading level={2} theme="gradient" align="center" className={styles.title}>
            {t('myWork')}
          </Heading>
        </AnimatedSection>

        {isFirstLoad && (
          <div data-testid="my-work-skeleton" aria-busy="true" aria-label={t('myWorkLoading')}>
            <CardGrid columns={1} gap="md">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} variant="rounded" width="100%" height={180} />
              ))}
            </CardGrid>
          </div>
        )}

        {isError && (
          <div data-testid="my-work-error">
            <EmptyState
              title={t('myWorkLoadError')}
              action={
                <Button type="button" variant="outline" onClick={() => onRetry?.()}>
                  {t('myWorkRetry')}
                </Button>
              }
            />
          </div>
        )}

        {/* Owner layout (2026-10-09): the size selector sits under the
            heading, right-aligned, above the cards — pagination stays
            centered at the bottom. Controls follow `showControls`. WU-5d:
            the group is now the kit PageSizeGroup (visuals ported verbatim
            into the kit, so the look is unchanged). */}
        {showControls && (
          <div className={styles.sizeRow}>
            <PageSizeGroup sizes={PAGE_SIZES} value={pageSize} onChange={handlePageSize} />
          </div>
        )}

        {showContent && (
          <CardGrid columns={1} gap="md">
            {windowRows.map((project, index) => (
              <AnimatedSection key={project.id} animation="fadeUp" delay={index * 100}>
                <ProjectCard
                  title={project.title}
                  description={language === 'en' ? project.description.en : project.description.ru}
                  backgroundImage={mediaUrl(project.image)}
                  techIcons={resolveTechIcons(project.techIcons, technologies)}
                  link={project.link}
                  role={
                    project.role
                      ? language === 'en'
                        ? project.role.en
                        : project.role.ru
                      : undefined
                  }
                  metrics={project.metrics}
                  year={project.year}
                  builtUsingLabel={t('builtUsing')}
                  linkLabel={t('link')}
                  onClick={() => handleProjectClick(project.id)}
                />
              </AnimatedSection>
            ))}
          </CardGrid>
        )}

        {/* Owner layout (2026-10-09): pagination centered at the bottom. */}
        {showControls && (
          <div className={styles.paginationRow}>
            <Pagination page={safePage} totalPages={totalPages} onPageChange={handlePageChange} />
          </div>
        )}

        {/* Empty State (i18n — R-7: no hardcoded copy) */}
        {showContent && projects.length === 0 && (
          <EmptyState title={t('noProjectsYet')} className={styles.emptyState} />
        )}
      </Container>
    </Section>
  );
};

MyWork.displayName = 'MyWork';

export default MyWork;
