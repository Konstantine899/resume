// ============================================
// AnimatedSection Component
// ============================================

import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  memo,
  useEffect,
  type CSSProperties,
  type ElementType,
  type MouseEvent,
  type ReactElement,
} from 'react';
import { useScrollAnimation } from '@/shared/lib/hooks/useScrollAnimation';
import { classNames, useMergeRefs } from '@/shared/lib/utils';
import type { AnimatedSectionComponent, AnimatedSectionProps } from '../model/types';
import { ANIMATION_CONSTANTS } from '../model/constants';
import styles from './AnimatedSection.module.scss';

type ClampOptions = {
  min: number;
  max: number;
  fallback: number;
};

const clampNumber = (value: number, { min, max, fallback }: ClampOptions): number => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
};

/**
 * AnimatedSection Component — scroll-triggered animations
 *
 * @example
 * // Basic usage with default fadeUp animation
 * ```tsx
 * <AnimatedSection>
 *   <h2>Content fades in on scroll</h2>
 * </AnimatedSection>
 * ```
 *
 * @example
 * // Custom animation and timing
 * ```tsx
 * <AnimatedSection
 *   animation="scaleIn"
 *   trigger="onScroll"
 *   delay={200}
 *   duration={1000}
 *   threshold={0.2}
 * >
 *   <p>Scales in with 200ms delay</p>
 * </AnimatedSection>
 * ```
 *
 * @example
 * // Manual trigger (for controlled animations)
 * ```tsx
 * const [animate, setAnimate] = useState(false);
 * <AnimatedSection trigger="manual" animate={animate}>
 *   <button onClick={() => setAnimate(true)}>Animate</button>
 * </AnimatedSection>
 * ```
 *
 * @example
 * // Polymorphic root element
 * ```tsx
 * <AnimatedSection as="a" href="/details">
 *   Details
 * </AnimatedSection>
 * ```
 */
const AnimatedSectionBase = forwardRef<HTMLElement, AnimatedSectionProps>(
  (
    {
      children,
      animation = 'fadeUp',
      trigger = 'onScroll',
      delay = ANIMATION_CONSTANTS.DEFAULT_DELAY,
      duration = ANIMATION_CONSTANTS.DEFAULT_DURATION,
      className = '',
      threshold = ANIMATION_CONSTANTS.DEFAULT_THRESHOLD,
      animate,
      onAnimationStart,
      onAnimationComplete,
      as,
      stagger = 0,
      style,
      onMouseEnter,
      ...props
    },
    ref
  ) => {
    const normalizedDelay = clampNumber(delay, {
      min: ANIMATION_CONSTANTS.MIN_DELAY,
      max: ANIMATION_CONSTANTS.MAX_DELAY,
      fallback: ANIMATION_CONSTANTS.DEFAULT_DELAY,
    });
    const normalizedDuration = clampNumber(duration, {
      min: ANIMATION_CONSTANTS.MIN_DURATION,
      max: ANIMATION_CONSTANTS.MAX_DURATION,
      fallback: ANIMATION_CONSTANTS.DEFAULT_DURATION,
    });
    const normalizedThreshold = clampNumber(threshold, {
      min: 0,
      max: 1,
      fallback: ANIMATION_CONSTANTS.DEFAULT_THRESHOLD,
    });
    const normalizedStagger = Number.isFinite(stagger) && stagger > 0 ? stagger : 0;

    // Only onScroll uses the observer; every trigger honors delay and animates
    // once per mount (manual resets via animate={false} to allow replay).
    const {
      ref: hookRef,
      isVisible,
      hasAnimated,
      isAnimating,
      triggerAnimation,
      resetAnimation,
    } = useScrollAnimation({
      threshold: normalizedThreshold,
      rootMargin: ANIMATION_CONSTANTS.DEFAULT_ROOT_MARGIN,
      delay: normalizedDelay,
      duration: normalizedDuration,
      triggerOnce: true,
      disabled: trigger !== 'onScroll',
      onAnimationStart,
      onAnimationComplete,
    });

    // Merge forwarded ref with hook's internal ref
    const mergedRef = useMergeRefs<HTMLElement>(ref, hookRef);

    // Trigger on mount
    useEffect(() => {
      if (trigger === 'onMount') {
        triggerAnimation();
      }
    }, [trigger, triggerAnimation]);

    // Handle manual trigger and reset/replay via animate toggle
    useEffect(() => {
      if (trigger === 'manual' && animate) {
        triggerAnimation();
      }
      if (trigger === 'manual' && !animate) {
        resetAnimation();
      }
    }, [trigger, animate, triggerAnimation, resetAnimation]);

    // Build animation classes using classNames utility
    const animationClasses = classNames(
      styles.animatedSection,
      styles[animation],
      isVisible && styles.visible,
      isAnimating && styles.animating,
      className
    );

    // Inline styles for CSS variables (component vars authoritative over caller style)
    const inlineStyles = {
      ...(style as CSSProperties | undefined),
      '--animation-delay': `${normalizedDelay}ms`,
      '--animation-duration': `${normalizedDuration}ms`,
    } as CSSProperties;

    // Build data-state for accessibility and testing; internal value is authoritative
    const dataState = isAnimating ? 'animating' : isVisible || hasAnimated ? 'visible' : 'hidden';

    const ComponentElement = (as ?? 'div') as ElementType;

    const renderedChildren =
      normalizedStagger > 0 && animation !== 'none'
        ? Children.map(children, (child, index) => {
            if (!isValidElement(child)) return child;
            // Only direct DOM-element children can safely receive stagger styling
            if (typeof child.type !== 'string') return child;

            const childProps = child.props as { className?: string; style?: CSSProperties };
            const existingTransitionDelay = childProps.style?.transitionDelay;
            const transitionDelay =
              existingTransitionDelay !== undefined && existingTransitionDelay !== ''
                ? existingTransitionDelay
                : `${index * normalizedStagger}ms`;

            return cloneElement(
              child as ReactElement<{ className?: string; style?: CSSProperties }>,
              {
                className: classNames(styles.staggerChild, childProps.className),
                style: {
                  ...childProps.style,
                  transitionDelay,
                },
              }
            );
          })
        : children;

    const handleMouseEnter = (event: MouseEvent<HTMLDivElement>) => {
      onMouseEnter?.(event);
      if (trigger === 'onHover') {
        triggerAnimation();
      }
    };

    const dataTestId = (props as { 'data-testid'?: string })['data-testid'] ?? 'animated-section';

    return (
      <ComponentElement
        {...props}
        ref={mergedRef}
        className={animationClasses}
        style={inlineStyles}
        onMouseEnter={handleMouseEnter}
        data-testid={dataTestId}
        data-state={dataState}
      >
        {renderedChildren}
      </ComponentElement>
    );
  }
);

AnimatedSectionBase.displayName = 'AnimatedSection';

const AnimatedSectionMemo = memo(AnimatedSectionBase);
AnimatedSectionMemo.displayName = 'AnimatedSection';

export const AnimatedSection = AnimatedSectionMemo as unknown as AnimatedSectionComponent;
