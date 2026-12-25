// ============================================
// AvatarAbout Component
// ============================================

import React, { useMemo } from 'react';
import { Image } from '@/shared/ui/Image';
import { classNames } from '@/shared/lib/utils/classNames';
import { AVATAR_HERO_SIZES } from '../../model/constants';
import { useAvatar } from '../Avatar/hooks/useAvatar';
import { AvatarFallback } from '../AvatarFallback/AvatarFallback';
import type { AvatarAboutProps } from '../../model/types';
import styles from './AvatarAbout.module.scss';

/**
 * AvatarAbout Component — avatar for About section with gradient border
 *
 * Uses shared useAvatar hook for image state management, AvatarFallback for initials.
 *
 * @example
 * // Basic usage
 * ```tsx
 * <AvatarAbout src="/user.jpg" alt="John Doe" size="lg" />
 * ```
 */
export const AvatarAbout = React.memo(
  ({
    alt = 'Avatar placeholder',
    src,
    srcSet,
    priority = false,
    size = 'lg',
    maxInitials,
    className = '',
    showSkeleton = true,
    forceLoading = false,
    children,
  }: AvatarAboutProps) => {
    const { imageStatus, showFallback, handleLoadSuccess, handleLoadError } = useAvatar({
      src,
      alt,
      size,
      variant: 'circle',
      showSkeleton,
      forceLoading,
    });

    const wrapperClasses = useMemo(
      () => classNames(styles.avatarAbout, styles[size], className),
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
        <div className={styles.avatarCircle}>
          <div className={styles.avatarInner}>
            {showFallback ? (
              <AvatarFallback
                name={alt}
                size={size}
                variant="circle"
                maxInitials={maxInitials}
                fillContainer
              />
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

AvatarAbout.displayName = 'AvatarAbout';
