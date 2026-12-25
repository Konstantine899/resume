// ============================================
// AvatarHero Component
// ============================================

import React, { useMemo } from 'react';
import { Image } from '@/shared/ui/Image';
import { classNames } from '@/shared/lib/utils/classNames';
import { AVATAR_HERO_SIZES } from '../../model/constants';
import { useAvatar } from '../Avatar/hooks/useAvatar';
import { AvatarFallback } from '../AvatarFallback/AvatarFallback';
import type { AvatarHeroProps } from '../../model/types';
import styles from './AvatarHero.module.scss';

/**
 * AvatarHero Component — hero-style avatar with glow and ring effects
 *
 * Uses shared useAvatar hook for image state management.
 *
 * @example
 * // Basic usage
 * ```tsx
 * <AvatarHero src="/user.jpg" alt="John Doe" size="xl" />
 * ```
 *
 * @example
 * // With glow and ring
 * ```tsx
 * <AvatarHero src="/user.jpg" alt="John Doe" showGlow showRing />
 * ```
 */
export const AvatarHero = React.memo(
  ({
    src,
    srcSet,
    priority = false,
    alt = 'Avatar',
    size = 'xl',
    className = '',
    showGlow = false,
    showRing = false,
    showSkeleton = true,
    forceLoading = false,
    children,
  }: AvatarHeroProps) => {
    const { imageStatus, showFallback, handleLoadSuccess, handleLoadError } = useAvatar({
      src,
      alt,
      size,
      variant: 'circle',
      showSkeleton,
      forceLoading,
      showGlow,
      showRing,
      heroStyle: true,
    });

    const wrapperClasses = useMemo(
      () => classNames(styles.avatarHero, styles[size], className),
      [size, className]
    );

    const avatarWidth = AVATAR_HERO_SIZES[size];
    const isDecorative = alt.trim() === '';

    return (
      <div
        className={wrapperClasses}
        {...(isDecorative ? {} : { role: 'img', 'aria-label': alt })}
        data-state={imageStatus}
        data-size={size}
        data-variant="circle"
      >
        {showGlow && <div className={styles.photoGlow} data-avatar-effect="glow" />}
        {showRing && <div className={styles.photoRing} data-avatar-effect="ring" />}

        <div className={styles.photoCircle}>
          <div className={styles.photoInner}>
            {showFallback ? (
              <AvatarFallback name={alt} size={size} variant="circle" fillContainer />
            ) : (
              <Image
                src={srcSet ? { src: src || '', srcSet } : src || ''}
                alt=""
                decorative
                variant="circular"
                width={avatarWidth}
                height={avatarWidth}
                placeholder={showSkeleton ? 'skeleton' : 'color'}
                showPlaceholder={showSkeleton}
                priority={priority}
                forceLoading={forceLoading}
                onLoadSuccess={handleLoadSuccess}
                onLoadError={handleLoadError}
              />
            )}
          </div>
        </div>

        {children}
      </div>
    );
  }
);

AvatarHero.displayName = 'AvatarHero';
