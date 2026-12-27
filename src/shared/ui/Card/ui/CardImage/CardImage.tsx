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
  className = '',
  height,
  width,
  objectFit = 'cover',
  style,
  onLoad,
  onError,
  ...rest
}) => {
  const imageClasses = classNames(styles.cardImage, className);
  const mergedStyle = { borderRadius: 'var(--radius-md)', ...style };

  return (
    <Image
      {...rest}
      className={imageClasses}
      src={src}
      alt={alt}
      height={height}
      width={width}
      objectFit={objectFit}
      variant="default"
      size="full"
      placeholder="skeleton"
      style={mergedStyle}
      onLoadSuccess={onLoad}
      onLoadError={onError}
    />
  );
};

CardImageComponent.displayName = 'CardImage';

export const CardImage = memo(CardImageComponent);
CardImage.displayName = 'CardImage';
