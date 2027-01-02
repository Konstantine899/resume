import { useCard } from '../lib/hooks/useCard';
import { getCardClasses } from './getCardClasses';
import { memo } from 'react';
import type { ComponentPropsWithoutRef, ElementType, ReactElement } from 'react';
import { useKeyboardAction } from '@/shared/lib/hooks/useKeyboardAction';
import type { CardOwnProps, CardProps } from '../model/types';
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
type OmittedProps<T, K extends PropertyKey> = Pick<T, Exclude<keyof T, K>>;

const omitProps = <T extends object, K extends PropertyKey>(
  props: T,
  keys: readonly K[]
): OmittedProps<T, K> => {
  const result = { ...props };
  for (const key of keys) {
    Reflect.deleteProperty(result, key);
  }
  return result as OmittedProps<T, K>;
};

const CARD_DISPATCH_KEYS = [
  'variant',
  'size',
  'radius',
  'fullWidth',
  'hoverable',
  'component',
] as const;

const CARD_BASE_KEYS = [...CARD_DISPATCH_KEYS, 'className', 'children', 'ref'] as const;

// SkillCardProps/AboutCardProps fields are not dispatched by Card: skill/about
// render the base Card inside Container. Strip them so they can never reach the DOM.
// Standard HTML attributes (including `title` on `about`) pass through untouched.
const SKILL_ONLY_KEYS = ['skillName', 'level', 'techIcons'] as const;
const ABOUT_ONLY_KEYS = ['icon'] as const;
const EMPTY_KEYS = [] as const;

const NATIVE_INTERACTIVE_TAGS = new Set([
  'button',
  'input',
  'select',
  'textarea',
  'summary',
  'option',
]);

const isNativeInteractiveElement = (normalizedTag: string, props: object): boolean => {
  if (NATIVE_INTERACTIVE_TAGS.has(normalizedTag)) return true;
  if (normalizedTag !== 'a' && normalizedTag !== 'area') return false;
  const href = (props as { href?: unknown }).href;
  return typeof href === 'string';
};

type CardDispatchProps = Pick<
  CardOwnProps,
  'variant' | 'size' | 'radius' | 'fullWidth' | 'hoverable' | 'className'
> & {
  component?: ElementType;
};

function CardComponentImpl<C extends ElementType = 'div'>(props: CardProps<C>): ReactElement {
  // Specialized variants omit the dispatch-only props from their public types.
  const baseProps: CardDispatchProps = props;
  const { safeVariant, safeSize, safeRadius } = useCard({
    variant: baseProps.variant,
    size: baseProps.size,
    radius: baseProps.radius,
  });
  const cardClasses = getCardClasses({
    variant: safeVariant,
    size: safeSize,
    radius: safeRadius,
    fullWidth: baseProps.fullWidth,
    hoverable: baseProps.hoverable,
    className: baseProps.className,
  });

  const eventProps = props as Partial<
    Pick<ComponentPropsWithoutRef<'div'>, 'onClick' | 'onKeyDown' | 'role' | 'tabIndex'>
  >;
  const onClick = eventProps.onClick as React.MouseEventHandler<HTMLElement> | undefined;
  const onKeyDown = eventProps.onKeyDown as React.KeyboardEventHandler<HTMLElement> | undefined;

  const Tag = (baseProps.component ?? 'div') as ElementType;
  const normalizedTag = typeof Tag === 'string' ? Tag.toLowerCase() : undefined;
  const isNativeDiv = normalizedTag === 'div';
  // Synthetic role/tabIndex/keydown semantics are only safe for string tags:
  // custom components are assumed to handle their own semantics.
  const supportsSyntheticInteraction =
    normalizedTag !== undefined && !isNativeInteractiveElement(normalizedTag, props);
  const isClickable = typeof onClick === 'function' && supportsSyntheticInteraction;
  const keyboardAction = useKeyboardAction({ enabled: isClickable });

  if (props.variant === 'project') {
    return <ProjectCard {...omitProps(props, CARD_DISPATCH_KEYS)} />;
  }

  if (props.variant === 'workHistory') {
    return <WorkHistoryCard {...omitProps(props, CARD_DISPATCH_KEYS)} />;
  }

  if (props.variant === 'contact') {
    return <ContactCard {...omitProps(props, CARD_DISPATCH_KEYS)} />;
  }

  const { children, ref } = props;
  const variantOnlyKeys =
    safeVariant === 'skill'
      ? SKILL_ONLY_KEYS
      : safeVariant === 'about'
        ? ABOUT_ONLY_KEYS
        : EMPTY_KEYS;
  const rest = omitProps(props, [...CARD_BASE_KEYS, ...variantOnlyKeys]);

  let interactionProps: React.HTMLAttributes<HTMLElement> | undefined;
  if (isClickable) {
    const handleClick = (event: React.MouseEvent<HTMLElement>) => {
      if (!isNestedEvent(event)) onClick?.(event);
    };
    const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
      if (isNestedEvent(event)) return;
      onKeyDown?.(event);
      if (!event.defaultPrevented) keyboardAction(event);
    };

    interactionProps = {
      role: eventProps.role ?? 'button',
      tabIndex: eventProps.tabIndex ?? 0,
      onClick: handleClick,
      onKeyDown: handleKeyDown,
    };
  }

  // Only attach the default group role for a native div; omit the `role` key
  // entirely for custom components so they receive props as untouched as possible.
  const roleProps = isNativeDiv ? { role: 'group' } : {};

  const cardElement = (
    <Tag
      ref={ref}
      className={cardClasses}
      {...roleProps}
      data-state={baseProps.hoverable !== false ? 'hoverable' : 'static'}
      data-variant={safeVariant}
      data-size={safeSize}
      data-radius={safeRadius}
      {...rest}
      {...interactionProps}
    >
      {children}
    </Tag>
  );

  // Wrap in Container for skill/about variants
  if (safeVariant === 'skill' || safeVariant === 'about') {
    return <Container size={safeVariant === 'skill' ? 'xl' : 'lg'}>{cardElement}</Container>;
  }

  return cardElement;
}

type CardComponent = (<C extends ElementType = 'div'>(props: CardProps<C>) => ReactElement) & {
  displayName: string;
  Header: typeof CardHeader;
  Body: typeof CardBody;
  Footer: typeof CardFooter;
  Image: typeof CardImage;
  Title: typeof CardTitle;
  Description: typeof CardDescription;
  Actions: typeof CardActions;
  Grid: typeof CardGrid;
  Meta: typeof CardMeta;
  Project: typeof ProjectCard;
  WorkHistory: typeof WorkHistoryCard;
  Contact: typeof ContactCard;
};

// React.memo yields a non-generic MemoExoticComponent callable and Object.assign
// only adds statics; neither preserves or sufficiently overlaps the generic
// CardComponent call signature. TypeScript rejects a direct `as CardComponent`
// assertion for insufficient overlap, so `as unknown as` is required to restore
// the public generic Card signature with compound statics.
const CardBase = Object.assign(memo(CardComponentImpl), {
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
}) as unknown as CardComponent;

CardBase.displayName = 'Card';

export const Card: CardComponent = CardBase;
