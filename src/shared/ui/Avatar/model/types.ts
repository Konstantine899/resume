/**
 * Размер аватара
 *
 * Основной Avatar: @sm — 40px, @md — 48px, @lg — 64px, @xl — 64px
 * (совпадает с lg).
 * Hero/About (AvatarHero, AvatarAbout): геройская шкала 100/200/300px —
 * @sm — 100px, @md — 200px, @lg — 300px, @xl — 300px (совпадает с lg).
 */
export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

/**
 * Форма аватара
 * @circle - круглый (50% border-radius)
 * @square - квадратный со скруглёнными углами
 * @portrait - портретный вариант: без chrome (border/background/radius),
 *   заполняет контейнер потребителя (fill-container) — для вырезанных
 *   PNG/WebP-портретов (About vitrina, D14)
 */
export type AvatarVariant = 'circle' | 'square' | 'portrait';

/**
 * Props для основного компонента Avatar
 */
export interface AvatarProps {
  /** URL изображения аватара */
  src?: string;
  /** Универсальный srcSet для responsive-портретов (media-pipeline WU-4). */
  srcSet?: string;
  /** Повысить приоритет загрузки для above-the-fold (media-pipeline WU-4). */
  priority?: boolean;
  /** Альтернативный текст для доступности (используется для инициалов) */
  alt?: string;
  /** Размер аватара */
  size?: AvatarSize;
  /** Форма аватара */
  variant?: AvatarVariant;
  /** Кастомный fallback компонент (вместо стандартного с инициалами) */
  fallback?: React.ReactNode;
  /** Дополнительный CSS класс */
  className?: string;
  /** Обработчик ошибки загрузки изображения */
  onError?: (event: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  /** Обработчик успешной загрузки изображения */
  onLoad?: (event: React.SyntheticEvent<HTMLImageElement, Event>) => void;
  /** Использовать геройский стиль с градиентом и эффектами */
  heroStyle?: boolean;
  /** Показать эффект свечения (glow) вокруг аватара */
  showGlow?: boolean;
  /** Показать декоративное кольцо вокруг аватара */
  showRing?: boolean;
  /** Показывать скелетон во время загрузки */
  showSkeleton?: boolean;
  /** Принудительно показать состояние загрузки */
  forceLoading?: boolean;
  /** Дочерние элементы */
  children?: React.ReactNode;
}

/**
 * Props для компонента AvatarFallback (отображение инициалов)
 */
export interface AvatarFallbackProps {
  /** Имя для генерации инициалов */
  name?: string;
  /** Размер аватара */
  size?: AvatarSize;
  /** Форма аватара */
  variant?: AvatarVariant;
  /** Максимальное количество инициалей (по умолчанию 2) */
  maxInitials?: number;
  /** Дополнительный CSS класс */
  className?: string;
  /** Растянуть на весь родительский контейнер (для Hero/About) */
  fillContainer?: boolean;
}

/**
 * Props для компонента AvatarHero (геройская версия аватара)
 */
export interface AvatarHeroProps extends Omit<
  AvatarProps,
  'variant' | 'fallback' | 'onError' | 'onLoad'
> {
  /** Показать эффект свечения */
  showGlow?: boolean;
  /** Показать декоративное кольцо */
  showRing?: boolean;
}

/**
 * Polymorphic props для Avatar
 * @description Позволяет рендерить Avatar как любой HTML элемент или React компонент
 * @example <Avatar component="article">...</Avatar>
 * @example <Avatar component={Link} href="/profile">...</Avatar>
 */
export type PolymorphicAvatarProps<C extends React.ElementType = 'div'> = {
  /** Полиморфный компонент для кастомизации корневого элемента */
  component?: C;
} & Omit<React.ComponentPropsWithoutRef<C>, keyof AvatarProps> &
  AvatarProps;

/**
 * Props для компонента AvatarAbout (версия для секции About)
 */
export interface AvatarAboutProps extends Omit<
  AvatarProps,
  'variant' | 'fallback' | 'onError' | 'onLoad' | 'showGlow' | 'showRing'
> {
  size?: 'sm' | 'md' | 'lg';
  /** Максимальное количество инициалей (по умолчанию 2) */
  maxInitials?: number;
}
