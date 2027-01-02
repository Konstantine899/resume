import { Heading } from '@/shared/ui/Heading';
import type { HeadingLevel } from '@/shared/ui/Heading';
import type { CardTitleProps } from '../../model/types';

const HEADING_LEVEL_BY_TAG = {
  h1: 1,
  h2: 2,
  h3: 3,
  h4: 4,
  h5: 5,
  h6: 6,
} as const satisfies Record<NonNullable<CardTitleProps['as']>, HeadingLevel>;

/**
 * Заголовок карточки. Делегирует рендеринг компоненту Heading
 * для консистентной типографики.
 *
 * @example
 * ```tsx
 * <Card>
 *   <Card.Title>Default h3 title</Card.Title>
 *   <Card.Title as="h2">Custom level</Card.Title>
 *   <Card.Title size="l" theme="gradient">Styled title</Card.Title>
 * </Card>
 * ```
 */
export const CardTitle = ({
  children,
  className,
  as = 'h3',
  size,
  theme = 'primary',
  align,
  ...props
}: CardTitleProps) => (
  <Heading
    as={as}
    level={HEADING_LEVEL_BY_TAG[as]}
    size={size}
    theme={theme}
    align={align}
    className={className}
    {...props}
  >
    {children}
  </Heading>
);

CardTitle.displayName = 'CardTitle';
