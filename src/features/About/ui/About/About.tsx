import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { AnimatedSection } from '@/shared/ui/AnimatedSection';
import { Avatar } from '@/shared/ui/Avatar';
import { Badge } from '@/shared/ui/Badge';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Heading } from '@/shared/ui/Heading';
import { Link } from '@/shared/ui/Link';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Section } from '@/shared/ui/Section';
import { Skeleton } from '@/shared/ui/Skeleton';
import { Fragment } from 'react';
import type { AboutFeatureProps, StackCatalogEntry } from '../../model/types/types';
import styles from './About.module.scss';
import { mediaSrcSet, mediaUrl } from '@/shared/lib/media';

/**
 * Contract v3 (SPEC E-3): `stack` carries slug keys only — the display name
 * resolves HERE in features (entities→entities is banned). Forward-compatible
 * `name ?? key`: the catalog gains `name` with the display-name branch, so
 * until then the slug itself renders (owner verdict, 2026-11-01). A key missing
 * from the catalog renders as-is — honest data, never a crash (plan criterion 5).
 */
const resolveStackLabel = (key: string, catalog: StackCatalogEntry[] | undefined): string =>
  catalog?.find((entry) => entry.key === key)?.name ?? key;

export const About: React.FC<AboutFeatureProps> = ({
  className = '',
  'data-testid': testId = 'about',
  content,
  status,
  technologies,
  onRetry,
}) => {
  const { t, language } = useLanguage();

  // E2 §6 states: first-load skeleton only when nothing is loaded yet; a
  // background refetch or rejected refetch with loaded content keeps it.
  // Without `status` (bare renders) the legacy nullable-content behavior stays.
  // Every section always renders: settled empty/error show placeholders
  // instead of hiding the section.
  const isFirstLoad = status === 'pending' && content == null;
  const isError = status === 'rejected' && content == null;
  const isEmpty = status !== undefined && content == null;

  // E2 §4.6: `undefined` and `[]` both render no stack badges — no
  // PROFILE_STACK or seed fallback in production.
  const stackKeys = content?.stack ?? [];

  if (isFirstLoad) {
    return (
      <Section
        size="xl"
        id="about"
        className={classNames(styles.aboutSection, className)}
        data-testid={testId}
      >
        <AnimatedSection delay={200}>
          <div className={styles.stack}>
            <div
              className={styles.panel}
              data-testid="about-skeleton"
              aria-busy="true"
              aria-label={t('aboutLoading')}
            >
              <Skeleton variant="text" width="60%" height={36} />
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} variant="text" width="100%" />
              ))}
            </div>
          </div>
        </AnimatedSection>
      </Section>
    );
  }

  if (isError) {
    return (
      <Section
        size="md"
        id="about"
        className={classNames(styles.aboutSection, className)}
        data-testid={testId}
      >
        <AnimatedSection delay={200}>
          <div className={styles.placeholder}>
            <div data-testid="about-error">
              <EmptyState
                compact
                title={
                  <Heading
                    level={1}
                    size="4xl"
                    className={classNames(styles.title, styles.placeholderTitle)}
                  >
                    {t('aboutLoadError')}
                  </Heading>
                }
                action={
                  <Button type="button" variant="outline" onClick={() => onRetry?.()}>
                    {t('aboutRetry')}
                  </Button>
                }
              />
            </div>
          </div>
        </AnimatedSection>
      </Section>
    );
  }

  if (isEmpty) {
    return (
      <Section
        size="md"
        id="about"
        className={classNames(styles.aboutSection, className)}
        data-testid={testId}
      >
        <AnimatedSection delay={200}>
          <div className={styles.placeholder}>
            <div data-testid="about-empty">
              <EmptyState
                compact
                title={
                  <Heading
                    level={1}
                    size="4xl"
                    className={classNames(styles.title, styles.placeholderTitle)}
                  >
                    {t('aboutEmpty')}
                  </Heading>
                }
              />
            </div>
          </div>
        </AnimatedSection>
      </Section>
    );
  }

  return (
    <Section
      size="xl"
      id="about"
      className={classNames(styles.aboutSection, className)}
      data-testid={testId}
    >
      <AnimatedSection delay={200}>
        <div className={styles.stack}>
          <div className={styles.panel} data-testid="about-panel">
            <span className={styles.accent} data-testid="about-accent" aria-hidden="true" />
            {/* The candidate name IS the page h1 (Hero was removed in
                ee547ca — this heading carries the document outline now;
                review fix, was a silent level-3). size="4xl" keeps the
                original visual scale — level alone would jump to 6xl. */}
            <Heading level={1} size="4xl" className={styles.title}>
              {content?.fullName ?? ''}
            </Heading>
            {/* Recruiter-audit P1: expanded multi-paragraph pitch (i18n both
                locales). Without content nothing is invented — no seed
                paragraphs render. */}
            <div className={styles.description}>
              {content?.descriptions.map((paragraph, index) => (
                <Paragraph key={index} theme="muted">
                  {paragraph[language]}
                </Paragraph>
              ))}
            </div>
            {/* Stack badges — resolved against the catalog (contract v3). */}
            {stackKeys.length > 0 && (
              <ul className={styles.stackBadges} data-testid="about-stack">
                {stackKeys.map((stackKey) => (
                  <li key={stackKey}>
                    <Badge variant="outline" size="sm">
                      {resolveStackLabel(stackKey, technologies)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
            {/* Stats row — translatable facts, separated by decorative dots.
                Without content no fallback stats are invented. */}
            <div className={styles.stats} data-testid="about-stats">
              {content?.stats
                ? Object.entries(content.stats).map(([key, value], index) => (
                    <Fragment key={key}>
                      {index > 0 && (
                        <span className={styles.statSeparator} aria-hidden="true">
                          ·
                        </span>
                      )}
                      <span className={styles.stat}>{value[language]}</span>
                    </Fragment>
                  ))
                : null}
            </div>
            {/* CTA row — `null` = deleted by the admin → the link is hidden;
                no content → no link (no seed fallback). */}
            {content && content.ctaLabel !== null && (
              <Link
                href="#contact"
                unstyled
                variant="primary"
                underline="never"
                className={styles.ctaButton}
              >
                {content.ctaLabel[language]}
              </Link>
            )}
          </div>
          {/* D14: the portrait runs through the kit Avatar portrait variant —
              transparent/contain/fill mapping lives inside Avatar now. The
              `.portrait` class stays on the root and owns the box (About.module
             .scss is intentionally untouched). */}
          <Avatar
            key={content?.portrait ?? 'about-portrait'}
            data-testid="about-portrait"
            src={content?.portrait ? mediaUrl(content.portrait) : ''}
            srcSet={content?.portrait ? mediaSrcSet(content.portrait) : undefined}
            priority
            alt=""
            variant="portrait"
            className={styles.portrait}
          />
        </div>
      </AnimatedSection>
    </Section>
  );
};
