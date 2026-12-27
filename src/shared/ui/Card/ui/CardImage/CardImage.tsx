import { memo } from 'react';
import { classNames } from '@/shared/lib/utils/classNames';
import { Image } from '@/shared/ui/Image';
import type { CardImageProps } from '../../model/types';
import styles from './CardImage.module.scss';

/**
 * CardImage — изображение карточки.
 *
 * `width`/`height` задают размеры контейнера Image (не HTML-атрибуты `<img>`).
 * Поддерживаемые HTML-атрибуты (`loading`, `data-*`, `aria-*` и т.п.)
 * пробрасываются в контент `<img>` по контракту shared Image.
 * `onLoad`/`onError` не пробрасываются в `<img>` напрямую: они бриджатся в
 * `Image`-колбэки `onLoadSuccess`/`onLoadError`, чтобы потребительские
 * обработчики вызывались и внутреннее состояние загрузки `Image` продолжало
 * обновляться (`loadingStatus`, fallback).
 */
const CardImageComponent: React.FC<CardImageProps> = ({
  src,
  alt = '',
  className,
  height,
  width,
  objectFit,
  style,
  onLoad,
  onError,
  ...rest
}) => (
  <Image
    {...rest}
    className={classNames(styles.cardImage, className)}
    src={src}
    alt={alt}
    height={height}
    width={width}
    objectFit={objectFit}
    size="full"
    placeholder="skeleton"
    style={{ borderRadius: 'var(--radius-md)', ...style }}
    onLoadSuccess={onLoad}
    onLoadError={onError}
  />
);

export const CardImage = memo(CardImageComponent);
CardImage.displayName = 'CardImage';
