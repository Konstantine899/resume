import { useToast } from '@/shared/lib/contexts/ToastContext';
import { useLanguage } from '@/shared/lib/i18n/hooks';
import { classNames } from '@/shared/lib/utils/classNames';
import { Paragraph } from '@/shared/ui/Paragraph';
import { AnimatedSection } from '@/shared/ui/AnimatedSection';
import { Button } from '@/shared/ui/Button';
import { EmptyState } from '@/shared/ui/EmptyState';
import { Section } from '@/shared/ui/Section';
import { Container } from '@/shared/ui/Container';
import { Heading } from '@/shared/ui/Heading';
import { CardGrid } from '@/shared/ui/Card';
import { Skeleton } from '@/shared/ui/Skeleton';
import { SKILLS_DATA } from '@/entities/Skill';
import type { SkillsFeatureProps } from '../model/types/types';
import { SkillItem } from './SkillItem/SkillItem';
import { SkillsCodeWrapper } from './SkillsCodeWrapper';
import styles from './Skills/Skills.module.scss';

/**
 * Внутренний компонент Skills без memo
 * @param props - Пропсы компонента
 * @returns React компонент секции навыков
 */
export const SkillsInner: React.FC<SkillsFeatureProps> = ({
  className = '',
  'data-testid': testId = 'skills',
  content,
  status,
  onRetry,
}) => {
  const { t } = useLanguage();
  const { addToast } = useToast();

  // The `developer.ts` snippet moved here from Hero (P9). `SkillsCode` and
  // `SkillsCodeWrapper` are hook-free by contract — `Code` executes function
  // children inside a `useMemo` — so every localized value and the toast
  // callback are resolved up here and passed down as props.
  const handleCodeCopy = (success: boolean) => {
    addToast({
      message: success ? t('codeCopied') : t('codeCopyFailed'),
      type: success ? 'success' : 'error',
      duration: success ? 2000 : 3000,
    });
  };

  // Legacy (no `status`, bare consumers/Storybook): only an omitted or null
  // `content` falls back to the entity seed; an explicit `[]` renders the
  // empty state. With `status` (E2 §6) the seed is never used — absence of
  // data is decided by the query state below. No react-redux in this slice
  // (R-5 hook-free).
  const data = status === undefined ? (content ?? SKILLS_DATA) : (content ?? []);

  // E2 §6 states: first-load skeleton only when nothing is loaded yet; a
  // pending background refetch with loaded content keeps rendering it.
  // Every section always renders: rejected shows an error placeholder with
  // retry, settled empty shows the empty placeholder instead of hiding.
  const isFirstLoad = status === 'pending' && data.length === 0;
  const isError = status === 'rejected' && data.length === 0;

  if (isFirstLoad) {
    return (
      <Section
        size="xl"
        id="skills"
        className={classNames(styles.skillsSection, className)}
        aria-label={t('skillsAriaLabel')}
        data-testid={testId}
      >
        <AnimatedSection animation="fadeUp">
          <Container size="lg" padding="lg">
            <Heading level={2} size="4xl" className={styles.title}>
              {t('mySkills')}
            </Heading>
            <div data-testid="skills-skeleton" aria-busy="true" aria-label={t('loading')}>
              <CardGrid columns={2} gap="md" className={styles.categoriesList}>
                {[0, 1, 2, 3].map((index) => (
                  <Skeleton key={index} variant="rounded" width="100%" height={280} />
                ))}
              </CardGrid>
            </div>
          </Container>
        </AnimatedSection>
      </Section>
    );
  }

  if (isError) {
    return (
      <Section
        size="xl"
        id="skills"
        className={classNames(styles.skillsSection, className)}
        aria-label={t('skillsAriaLabel')}
        data-testid={testId}
      >
        <AnimatedSection animation="fadeUp">
          <Container size="lg" padding="lg">
            <Heading level={2} size="4xl" className={styles.title}>
              {t('mySkills')}
            </Heading>
            <div data-testid="skills-error">
              <EmptyState
                title={t('skillsLoadError')}
                action={
                  <Button type="button" variant="primary" onClick={() => onRetry?.()}>
                    {t('skillsRetry')}
                  </Button>
                }
              />
            </div>
          </Container>
        </AnimatedSection>
      </Section>
    );
  }

  // Empty state handling (`[]` is a real empty result, not a seed fallback).
  if (data.length === 0) {
    return (
      <Section
        size="xl"
        id="skills"
        className={classNames(styles.skillsSection, className)}
        aria-label={t('skillsAriaLabel')}
        data-testid={testId}
      >
        <AnimatedSection animation="fadeUp">
          <Container size="lg" padding="lg">
            {/* Section title = h2: About carries the page h1 (review fix),
                categories below are h3 — no skipped levels (heading-order).
                size="4xl" pins the pre-fix visual scale. */}
            <Heading level={2} size="4xl" className={styles.title}>
              {t('mySkills')}
            </Heading>
            {/* tertiary (--color-text-secondary) passes axe AA on --background-secondary;
                muted (#666d7a on #e8e6e3) sits below the 4.5:1 threshold. */}
            <Paragraph theme="tertiary" align="center" className={styles.emptyState}>
              {t('skillsEmpty')}
            </Paragraph>
          </Container>
        </AnimatedSection>
      </Section>
    );
  }

  return (
    <Section
      size="xl"
      id="skills"
      className={classNames(styles.skillsSection, className)}
      aria-label={t('skillsAriaLabel')}
      data-testid={testId}
    >
      <AnimatedSection animation="fadeUp">
        <Container size="lg" padding="lg">
          {/* See above: section h2 under the About h1 (heading-order);
              size pins the old h3 scale. */}
          <Heading level={2} size="4xl" className={styles.title}>
            {t('mySkills')}
          </Heading>
          <SkillsCodeWrapper
            role={t('skillsCodeRole')}
            focus={t('skillsCodeFocus')}
            onCopyResult={handleCodeCopy}
          />
          <CardGrid columns={2} gap="md" role="list" className={styles.categoriesList}>
            {data.map((categoryData, index) => (
              <AnimatedSection key={categoryData.category} animation="fadeIn" delay={index * 30}>
                <SkillItem categoryData={categoryData} delay={index * 30} />
              </AnimatedSection>
            ))}
          </CardGrid>
        </Container>
      </AnimatedSection>
    </Section>
  );
};
