// ============================================
// ProjectCard Component
// ============================================

import { classNames } from '@/shared/lib/utils/classNames';
import { mediaUrl } from '@/shared/lib/media';
import { Link } from '@/shared/ui/Link';
import { Paragraph } from '@/shared/ui/Paragraph';
import { useLanguage } from '@/shared/lib/i18n';
import { useKeyboardAction } from '@/shared/lib/hooks/useKeyboardAction';
import { memo } from 'react';
import type { ProjectCardProps } from '../../model/types';
import { escapeCssUrl } from '../../lib/utils/escapeCssUrl';
import { isNestedEvent } from '../../lib/utils/isEventFromNestedInteractive';
import styles from './ProjectCard.module.scss';

/**
 * ProjectCard Component — карточка проекта для портфолио
 *
 * Accessibility:
 * - `onClick` без `link`: корневой элемент получает `role="button"`, `tabIndex={0}`
 *   и активацию с клавиатуры (Enter/Space).
 * - `link` без `onClick`: корень не интерактивен, интерактивна только ссылка.
 * - `onClick` вместе с `link`: корень остаётся неинтерактивной обёрткой, а
 *   нессылочный контент оборачивается во внутренний `role="button"`; ссылка
 *   рендерится соседним элементом, а не потомком кнопки (без вложенного
 *   интерактива).
 *
 * @example
 * // Basic usage
 * ```tsx
 * <ProjectCard
 *   title="Dragonfly"
 *   description="Вертикально интегрированная каннабис-компания"
 *   backgroundImage="/dragonfly.jpg"
 *   techIcons={[{ name: 'React', url: '/react.svg' }]}
 *   link="https://dragonflyprocessing.com"
 * />
 * ```
 *
 * @example
 * // Minimal usage
 * ```tsx
 * <ProjectCard title="Project Name" description="Brief description" />
 * ```
 */
const ProjectCardComponent: React.FC<ProjectCardProps> = ({
  title,
  description,
  backgroundImage,
  techIcons,
  link,
  builtUsingLabel,
  linkLabel,
  role,
  metrics,
  year,
  className,
  children,
  onClick,
  ref,
  ...rest
}) => {
  const { t } = useLanguage();
  const hasOnClick = Boolean(onClick);
  const hasYear = year !== undefined;
  const keyboardAction = useKeyboardAction({ enabled: hasOnClick });

  const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isNestedEvent(event)) onClick?.();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isNestedEvent(event)) keyboardAction(event);
  };

  const interactionProps = {
    role: 'button' as const,
    tabIndex: 0,
    onClick: handleClick,
    onKeyDown: handleKeyDown,
  };

  const primaryContent = (
    <>
      {title && <h3 className={styles.title}>{title}</h3>}
      {(role || hasYear) && (
        <p className={styles.meta}>
          {role && <span className={styles.role}>{role}</span>}
          {role && hasYear && (
            <span className={styles.metaDivider} aria-hidden="true">
              ·
            </span>
          )}
          {hasYear && <span className={styles.year}>{year}</span>}
        </p>
      )}
      {description && (
        <Paragraph lineClamp={3} theme="muted">
          {description}
        </Paragraph>
      )}
      {metrics?.length ? (
        <div className={styles.metrics}>
          {metrics.map((metric, index) => (
            <span key={`${metric}-${index}`} className={styles.metric}>
              {metric}
            </span>
          ))}
        </div>
      ) : null}
      {techIcons?.length ? (
        <div className={styles.techSection}>
          <Paragraph as="span" size="xs" theme="muted">
            {builtUsingLabel ?? t('builtUsing')}
          </Paragraph>
          <div className={styles.techIcons}>
            {techIcons.map((tech, index) => (
              <img
                key={`${tech.url}-${index}`}
                src={mediaUrl(tech.url)}
                alt={tech.name || (tech.url.split('/').pop() ?? tech.url)}
                width={24}
                height={24}
                loading="lazy"
                className={classNames(
                  styles.techIcon,
                  tech.invertInDark ? styles.techIconInvert : undefined
                )}
                title={tech.name}
              />
            ))}
          </div>
        </div>
      ) : null}
    </>
  );

  return (
    <div
      ref={ref}
      className={classNames(styles.projectCard, className)}
      {...rest}
      {...(hasOnClick && !link ? interactionProps : undefined)}
    >
      {backgroundImage && (
        <div
          className={styles.backgroundImage}
          style={{ backgroundImage: `url('${escapeCssUrl(backgroundImage)}')` }}
        />
      )}

      <div className={styles.gradientOverlay} />

      <div className={styles.content}>
        {hasOnClick && link ? <div {...interactionProps}>{primaryContent}</div> : primaryContent}
        {children}
        {link && (
          <div className={styles.linkSection}>
            <Paragraph as="span" size="xs" theme="muted">
              {linkLabel ?? t('link')}
            </Paragraph>
            <Link
              href={link}
              variant="ghost"
              size="sm"
              external
              showExternalIcon={false}
              className={styles.link}
            >
              {link.replace(/^https?:\/\//, '')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export const ProjectCard = memo(ProjectCardComponent);
ProjectCard.displayName = 'ProjectCard';
