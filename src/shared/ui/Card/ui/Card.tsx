import { useCard } from '../lib/hooks/useCard';
import { memo, createElement } from 'react';
import type { ElementType } from 'react';
import { useKeyboardAction } from '@/shared/lib/hooks/useKeyboardAction';
import type {
  CardOwnProps,
  ProjectCardProps,
  WorkHistoryCardProps,
  ContactCardProps,
} from '../model/types';
import { Container } from '@/shared/ui/Container';
import { ProjectCard } from './ProjectCard';
import { WorkHistoryCard } from './WorkHistoryCard';
import { ContactCard } from './ContactCard';
import { CardHeader } from './CardHeader';
import { CardBody } from './CardBody';
import { CardFooter } from './CardFooter';
import { CardImage } from './CardImage';
import { CardTitle } from './CardTitle';
import { CardDescription } from './CardDescription';
import { CardActions } from './CardActions';
import { CardGrid } from './CardGrid';
import { CardMeta } from './CardMeta';
import { isNestedEvent } from '../lib/utils/isEventFromNestedInteractive';

/**
 * Card — универсальный компонент-контейнер для контента.
 *
 * @remarks
 * **Container Integration:**
 * - Variants `skill` и `about` автоматически оборачиваются в `Container` для центрирования и ограничения ширины
 * - `skill` variant: Container size="xl" (1280px max-width)
 * - `about` variant: Container size="lg" (1024px max-width)
 *
 * **Polymorphic:**
 * - Default element: `<div>`
 * - Use `component` prop для рендеринга как `<section>`, `<article>`, `<a>`, `<form>`, etc.
 *
 * **Variants:**
 * - `default` — базовый стиль
 * - `skill` — для навыков (авто-Container xl)
 * - `about` — для секций "о себе" (авто-Container lg)
 * - `project` — для проектов (специализированный)
 * - `workHistory` — для опыта работы (специализированный)
 * - `contact` — для контактов (специализированный)
 * - `codeBlock` — для блоков кода
 *
 * @example
 * // Basic usage
 * ```tsx
 * <Card>Content</Card>
 * ```
 *
 * @example
 * // Skill variant (auto-wrapped in Container size="xl")
 * ```tsx
 * <Card variant="skill">Skill content</Card>
 * ```
 *
 * @example
 * // About variant (auto-wrapped in Container size="lg")
 * ```tsx
 * <Card variant="about">About content</Card>
 * ```
 *
 * @example
 * // Polymorphic as section
 * ```tsx
 * <Card component="section">Section card</Card>
 * ```
 *
 * @example
 * // Compound components
 * ```tsx
 * <Card>
 *   <Card.Header>Title</Card.Header>
 *   <Card.Body>Content</Card.Body>
 *   <Card.Footer>Footer</Card.Footer>
 * </Card>
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface CardProps extends CardOwnProps, Record<string, any> {
  component?: ElementType;
}

const CardComponent = (props: CardProps) => {
  const { variant, size, radius, fullWidth, hoverable, className, children, component, ...rest } =
    props;

  const onClick = rest.onClick as React.MouseEventHandler<HTMLElement> | undefined;
  const onKeyDown = rest.onKeyDown as React.KeyboardEventHandler<HTMLElement> | undefined;
  const { cardClasses, safeVariant, safeSize, safeRadius } = useCard({
    variant,
    size,
    radius,
    fullWidth,
    hoverable,
    className,
  });

  const Tag = component ?? 'div';
  const isNativeDiv = Tag === 'div';
  const isClickableDiv = isNativeDiv && typeof onClick === 'function';
  const keyboardAction = useKeyboardAction({ enabled: isClickableDiv });

  if (safeVariant === 'project') {
    return <ProjectCard {...(rest as unknown as ProjectCardProps)} className={className} />;
  }

  if (safeVariant === 'workHistory') {
    return <WorkHistoryCard {...(rest as unknown as WorkHistoryCardProps)} className={className} />;
  }

  if (safeVariant === 'contact') {
    return (
      <ContactCard {...(rest as unknown as ContactCardProps)} className={className}>
        {children}
      </ContactCard>
    );
  }

  const elementProps: Record<string, unknown> = {
    className: cardClasses,
    role: isNativeDiv ? 'group' : undefined,
    'data-state': hoverable !== false ? 'hoverable' : 'static',
    'data-variant': safeVariant,
    'data-size': safeSize,
    'data-radius': safeRadius,
    ...rest,
  };

  if (isClickableDiv) {
    const handleClick = (event: React.MouseEvent<HTMLElement>) => {
      if (!isNestedEvent(event)) onClick?.(event);
    };
    const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      if (isNestedEvent(event)) return;
      onKeyDown?.(event);
      if (!event.defaultPrevented) keyboardAction(event);
    };

    elementProps.role = rest.role ?? 'button';
    elementProps.tabIndex = rest.tabIndex ?? 0;
    elementProps.onClick = handleClick;
    elementProps.onKeyDown = handleKeyDown;
  }

  const cardElement = createElement(Tag, elementProps, children);

  // Wrap in Container for skill/about variants
  if (safeVariant === 'skill' || safeVariant === 'about') {
    return <Container size={safeVariant === 'skill' ? 'xl' : 'lg'}>{cardElement}</Container>;
  }

  return cardElement;
};

const Card = Object.assign(memo(CardComponent), {
  Header: CardHeader,
  Body: CardBody,
  Footer: CardFooter,
  Image: CardImage,
  Title: CardTitle,
  Description: CardDescription,
  Actions: CardActions,
  Grid: CardGrid,
  Meta: CardMeta,
  Project: ProjectCard,
  WorkHistory: WorkHistoryCard,
  Contact: ContactCard,
});

Card.displayName = 'Card';

export { Card };
