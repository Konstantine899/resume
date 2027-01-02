// ============================================
// WorkHistoryCard Component
// ============================================

import { memo } from 'react';
import { classNames as cn } from '@/shared/lib/utils/classNames';
import { Badge } from '@/shared/ui/Badge';
// Direct imports (not the Card barrel) to avoid a circular dependency:
// Card.tsx itself imports this file, and the barrel goes through Card.tsx.
import { CardBody } from '../CardBody';
import { CardHeader } from '../CardHeader';
import { Heading } from '@/shared/ui/Heading';
import { Icon } from '@/shared/ui/Icon';
import { Link } from '@/shared/ui/Link';
import { Paragraph } from '@/shared/ui/Paragraph';
import { Divider } from '@/shared/ui/Divider';
import { MapPin } from 'lucide-react';
import type { WorkHistoryCardProps } from '../../model/types';
import styles from './WorkHistoryCard.module.scss';
import cardStyles from '../Card.module.scss';

/**
 * Derives unique React keys for string lists.
 *
 * Duplicate or suffix-colliding values (e.g. `['x', 'x', 'x#1']`) fall back to
 * occurrence-based `#N` suffixes. Keys stay unique, but for identical or
 * colliding items the assigned suffix depends on order: reordering such items
 * can change their keys. This is inherent because duplicates have no identity.
 */
const withStableKeys = (items: readonly string[]): { key: string; value: string }[] => {
  const usedKeys = new Set<string>();
  return items.map((value) => {
    let key = value;
    let suffix = 0;
    while (usedKeys.has(key)) {
      suffix += 1;
      key = `${value}#${suffix}`;
    }
    usedKeys.add(key);
    return { key, value };
  });
};

/**
 * WorkHistoryCard Component — карточка истории работы для резюме
 *
 * @example
 * // Basic usage
 * ```tsx
 * <WorkHistoryCard
 *   title="Senior Full-Stack Developer"
 *   company="Tech Corp International"
 *   period="2022 — Present"
 *   periodBadge="Настоящее время"
 *   location="Remote"
 *   achievements={['Led team of 5 developers']}
 *   techStack={['React', 'Node.js', 'AWS']}
 * />
 * ```
 *
 * @example
 * // Minimal usage
 * ```tsx
 * <WorkHistoryCard title="Developer" company="Company Name" />
 * ```
 */
const WorkHistoryCardComponent: React.FC<WorkHistoryCardProps> = ({
  title,
  company,
  companyUrl,
  period,
  periodBadge,
  location,
  achievements,
  techStack,
  className,
  children,
  ref,
  ...rest
}) => {
  return (
    <div ref={ref} className={cn(cardStyles.card, cardStyles.workHistory, className)} {...rest}>
      <CardHeader className={styles.header}>
        <div className={styles.headerContent}>
          <div className={styles.titleGroup}>
            {/* no size prop — .title owns the typography scale (sm→2xl) */}
            <Heading level={3} theme="primary" className={styles.title}>
              {title}
            </Heading>
            {company && (
              <Paragraph as="span" weight="semibold" className={styles.company}>
                {companyUrl ? (
                  <Link
                    href={companyUrl}
                    external
                    showExternalIcon={false}
                    variant="text-primary"
                    size="sm"
                    className={styles.companyLink}
                  >
                    {company}
                  </Link>
                ) : (
                  company
                )}
              </Paragraph>
            )}
          </div>
          {(period || periodBadge) && (
            <div className={styles.periodGroup}>
              {period && (
                <Paragraph as="span" size="s" theme="muted" className={styles.period}>
                  {period}
                </Paragraph>
              )}
              {periodBadge && (
                <Badge variant="accent" size="sm">
                  {periodBadge}
                </Badge>
              )}
            </div>
          )}
        </div>
      </CardHeader>

      <CardBody className={styles.body}>
        {location && (
          <div className={styles.location}>
            <Icon name={MapPin} size={14} color="foreground-muted" decorative />
            <Paragraph as="span" size="xs">
              {location}
            </Paragraph>
          </div>
        )}

        {achievements?.length ? (
          <ul className={styles.achievements}>
            {withStableKeys(achievements).map(({ key, value }) => (
              <li key={key}>
                <Paragraph as="span" size="xs">
                  {value}
                </Paragraph>
              </li>
            ))}
          </ul>
        ) : null}

        {techStack?.length ? (
          <div className={styles.techStack}>
            <Divider className={styles.techDivider} />
            <div className={styles.techBadges}>
              {withStableKeys(techStack).map(({ key, value }) => (
                <Badge key={key} variant="accent" size="sm">
                  {value}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        {children}
      </CardBody>
    </div>
  );
};

export const WorkHistoryCard = memo(WorkHistoryCardComponent);
WorkHistoryCard.displayName = 'WorkHistoryCard';
