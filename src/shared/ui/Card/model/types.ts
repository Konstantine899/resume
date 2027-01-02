// ============================================
// Card Component - TypeScript Types
// ============================================

import type {
  HTMLAttributes,
  ImgHTMLAttributes,
  ReactNode,
  MouseEvent,
  ElementType,
  ComponentPropsWithoutRef,
  ComponentRef,
  ForwardedRef,
} from 'react';

// ============================================
// Polymorphic Types
// ============================================

export type PolymorphicProps<C extends ElementType, P = Record<string, never>> = {
  component?: C;
} & Omit<ComponentPropsWithoutRef<C>, keyof P> &
  P;

// ============================================
// Base Types
// ============================================

/**
 * Варианты стилей карточки
 */
export type CardVariant =
  'default' | 'project' | 'workHistory' | 'skill' | 'about' | 'codeBlock' | 'contact';

/**
 * Размеры карточки
 */
export type CardSize = 'compact' | 'default' | 'large';

/**
 * Радиус скругления углов
 */
export type CardRadius = 'rounded' | 'roundedXl' | 'rounded2xl';

/**
 * Иконка технологии с метаданными
 */
export interface TechIcon {
  name?: string;
  url: string;
  invertInDark?: boolean;
}

// ============================================
// Base Card Own Props (non-polymorphic)
// ============================================

export interface CardOwnProps {
  variant?: CardVariant;
  size?: CardSize;
  radius?: CardRadius;
  fullWidth?: boolean;
  hoverable?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Props для базового компонента Card (default = div)
 */
export type BaseCardProps<C extends ElementType = 'div'> = PolymorphicProps<C, CardOwnProps> & {
  ref?: ForwardedRef<ComponentRef<C>>;
};

/**
 * Props для специализированных вариантов Card (project/workHistory/contact/skill/about)
 * и остальных вариантов (default/codeBlock) с дискриминацией по `variant`.
 *
 * `project`/`workHistory`/`contact` dispatch to their dedicated components, which
 * always render a `div` and do not support `component`, `fullWidth` or `hoverable`;
 * their branches use the specialized props directly so unsupported props are
 * rejected by the type checker instead of being silently dropped.
 * `skill`/`about` are rendered by the base Card (Container wrapper only), so
 * they do not expose `SkillCardProps`/`AboutCardProps` fields on `Card`.
 *
 * @remarks
 * Because this is a discriminated union, `variant` must be passed as a literal
 * to get the specialized prop checking. A non-literal value typed as
 * `CardVariant` (e.g. `const v: CardVariant = ...; <Card variant={v} />`) is
 * not assignable to this union; widening it would re-allow `component`,
 * `fullWidth` and `hoverable` on specialized variants, so use a literal or
 * narrow with `as const`/a conditional.
 */
export type CardProps<C extends ElementType = 'div'> =
  | (ProjectCardProps & { variant: 'project' })
  | (WorkHistoryCardProps & { variant: 'workHistory' })
  | (ContactCardProps & { variant: 'contact' })
  | (Omit<BaseCardProps<C>, 'variant'> & { variant: 'skill' })
  | (Omit<BaseCardProps<C>, 'variant'> & { variant: 'about' })
  | (Omit<BaseCardProps<C>, 'variant'> & {
      variant?: Exclude<CardVariant, 'project' | 'workHistory' | 'contact' | 'skill' | 'about'>;
    });

// ============================================
// Specialized Card Props
// ============================================

/**
 * Props для карточки проекта (ProjectCard)
 */
export interface ProjectCardProps
  extends
    Omit<ComponentPropsWithoutRef<'div'>, 'title' | 'role' | 'onClick'>,
    Omit<CardOwnProps, 'variant' | 'size' | 'radius' | 'fullWidth' | 'hoverable'> {
  ref?: ForwardedRef<HTMLDivElement>;
  title: string;
  description?: string;
  backgroundImage?: string;
  techIcons?: TechIcon[];
  link?: string | null;
  linkLabel?: string;
  builtUsingLabel?: string;
  /** Localized role line under the title (recruiter audit P1). */
  role?: string;
  /** Outcome metric chips — rendered only when non-empty, never invented. */
  metrics?: string[];
  /** Project year chip — rendered only when set. */
  year?: number;
  onClick?: () => void;
}

/**
 * Props для карточки истории работы (WorkHistoryCard)
 */
export interface WorkHistoryCardProps
  extends
    Omit<ComponentPropsWithoutRef<'div'>, 'title'>,
    Omit<CardOwnProps, 'variant' | 'size' | 'radius' | 'fullWidth' | 'hoverable'> {
  ref?: ForwardedRef<HTMLDivElement>;
  title: string;
  company?: string;
  /** Verified company website — when set, the company name renders as an external link. */
  companyUrl?: string;
  period?: string;
  periodBadge?: string;
  location?: string;
  achievements?: string[];
  techStack?: string[];
}

/**
 * Props для контактной карточки (ContactCard)
 */
export interface ContactCardProps
  extends
    Omit<ComponentPropsWithoutRef<'div'>, 'title'>,
    Omit<CardOwnProps, 'variant' | 'size' | 'radius' | 'fullWidth' | 'hoverable'> {
  ref?: ForwardedRef<HTMLDivElement>;
  title?: string;
  icon?: ReactNode;
  children?: ReactNode;
}

/**
 * Props для карточки навыка (SkillCard)
 */
export interface SkillCardProps extends CardOwnProps {
  skillName?: string;
  level?: number;
  techIcons?: TechIcon[];
}

/**
 * Props для карточки About (AboutCard)
 */
export interface AboutCardProps extends CardOwnProps {
  title?: string;
  icon?: ReactNode;
  children?: ReactNode;
}

// ============================================
// Composition API Types
// ============================================

export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  withBorder?: boolean;
}

export interface CardBodyProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  withBorder?: boolean;
}

export interface CardImageProps extends Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | 'alt' | 'width' | 'height'
> {
  src: string;
  alt?: string;
  className?: string;
  /** Container height (not the HTML `<img>` attribute). */
  height?: string | number;
  /** Container width (not the HTML `<img>` attribute). */
  width?: string | number;
  onLoadStart?: () => void;
  objectFit?: 'cover' | 'contain' | 'fill' | 'none' | 'scale-down';
}

// ============================================
// CardTitle Props
// ============================================

export interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
  /** Visual size (maps to Heading size) */
  size?: 'xs' | 's' | 'm' | 'l' | 'xl' | 'xxl' | '3xl' | '4xl' | '5xl';
  /** Color theme (maps to Heading theme) */
  theme?: 'primary' | 'muted' | 'inverted' | 'error' | 'gradient';
  /** Text alignment */
  align?: 'left' | 'center' | 'right';
}

// ============================================
// CardDescription Props
// ============================================

export interface CardDescriptionProps extends HTMLAttributes<HTMLParagraphElement> {
  children: ReactNode;
  className?: string;
}

// ============================================
// CardActions Props
// ============================================

export type CardActionsAlign = 'start' | 'center' | 'end';

export interface CardActionsProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  align?: CardActionsAlign;
}

// ============================================
// CardGrid Props
// ============================================

export type CardGridColumns = 1 | 2 | 3 | 4;
export type CardGridGap = 'sm' | 'md' | 'lg';

export interface CardGridProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  columns?: CardGridColumns;
  gap?: CardGridGap;
}

// ============================================
// CardMeta Props
// ============================================

export interface CardMetaProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
}

// ============================================
// Event Types
// ============================================

export interface CardClickEvent {
  originalEvent: MouseEvent<HTMLDivElement>;
  targetType: 'card' | 'header' | 'footer' | 'body';
}

export type CardClickHandler = (event: CardClickEvent) => void;

export type CardHoverHandler = (isHovered: boolean) => void;
