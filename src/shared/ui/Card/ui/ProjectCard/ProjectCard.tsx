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
import { isEventFromNestedInteractive } from '../../lib/utils/isEventFromNestedInteractive';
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
  className = '',
  onClick,
}) => {
  const { t } = useLanguage();
  const builtUsingDisplay = builtUsingLabel ?? t('builtUsing');
  const linkDisplay = linkLabel ?? t('link');
  const isRootInteractive = Boolean(onClick) && !link;
  const hasSplitInteractive = Boolean(onClick) && Boolean(link);
  const keyboardAction = useKeyboardAction({ enabled: Boolean(onClick) });

  const handleClick = onClick
    ? (event: React.MouseEvent<HTMLDivElement>) => {
        if (isEventFromNestedInteractive(event.target, event.currentTarget)) return;
        onClick();
      }
    : undefined;

  const handleKeyDown = onClick
    ? (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (isEventFromNestedInteractive(event.target, event.currentTarget)) return;
        keyboardAction(event);
      }
    : undefined;

  const primaryContent = (
    <>
      {title && <h3 className={styles.title}>{title}</h3>}
      {(role || year !== undefined) && (
        <p className={styles.meta}>
          {role && <span className={styles.role}>{role}</span>}
          {role && year !== undefined && (
            <span className={styles.metaDivider} aria-hidden="true">
              ·
            </span>
          )}
          {year !== undefined && <span className={styles.year}>{year}</span>}
        </p>
      )}
      {description && (
        <Paragraph lineClamp={3} theme="muted">
          {description}
        </Paragraph>
      )}
      {metrics && metrics.length > 0 && (
        <div className={styles.metrics}>
          {metrics.map((metric, index) => (
            <span key={`${metric}-${index}`} className={styles.metric}>
              {metric}
            </span>
          ))}
        </div>
      )}
      {techIcons && techIcons.length > 0 && (
        <div className={styles.techSection}>
          <Paragraph as="span" size="xs" theme="muted">
            {builtUsingDisplay}
          </Paragraph>
          <div className={styles.techIcons}>
            {techIcons.map((tech, index) => (
              <img
                key={`${tech.url}-${index}`}
                src={mediaUrl(tech.url)}
                alt={tech.name || (tech.url.split('/').pop() ?? tech.url)}
                className={classNames(
                  styles.techIcon,
                  tech.invertInDark ? styles.techIconInvert : undefined
                )}
                title={tech.name}
              />
            ))}
          </div>
        </div>
      )}
    </>
  );

  return (
    <div
      className={classNames(styles.projectCard, className)}
      onClick={isRootInteractive ? handleClick : undefined}
      role={isRootInteractive ? 'button' : undefined}
      tabIndex={isRootInteractive ? 0 : undefined}
      onKeyDown={isRootInteractive ? handleKeyDown : undefined}
    >
      {backgroundImage && (
        <div
          className={styles.backgroundImage}
          style={{ backgroundImage: `url('${escapeCssUrl(backgroundImage)}')` }}
        />
      )}

      <div className={styles.gradientOverlay} />

      <div className={styles.content}>
        {hasSplitInteractive ? (
          <div role="button" tabIndex={0} onClick={handleClick} onKeyDown={handleKeyDown}>
            {primaryContent}
          </div>
        ) : (
          primaryContent
        )}
        {link && (
          <div className={styles.linkSection}>
            <Paragraph as="span" size="xs" theme="muted">
              {linkDisplay}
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

ProjectCardComponent.displayName = 'ProjectCard';

export const ProjectCard = memo(ProjectCardComponent);
ProjectCard.displayName = 'ProjectCard';
