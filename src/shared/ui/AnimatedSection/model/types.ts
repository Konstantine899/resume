// ============================================
// AnimatedSection Component - TypeScript Types
// ============================================

import type {
  ComponentPropsWithoutRef,
  ComponentRef,
  ElementType,
  ForwardedRef,
  ReactElement,
  ReactNode,
} from 'react';

/**
 * Animation types
 */
export type AnimationType =
  | 'fadeIn' // Simple fade in
  | 'fadeUp' // Fade in from bottom
  | 'fadeDown' // Fade in from top
  | 'slideInLeft' // Slide in from left
  | 'slideInRight' // Slide in from right
  | 'scaleIn' // Scale in from small
  | 'none'; // No animation

/**
 * Animation trigger types
 *
 * - `onMount`: starts the animation when the component mounts (no observer)
 * - `onScroll`: starts when the element enters the viewport (IntersectionObserver)
 * - `onHover`: starts on mouse enter, once per mount (no observer)
 * - `manual`: starts when `animate` becomes true; `animate={false}` after
 *   completion resets the animation so a later `animate={true}` can replay it
 */
export type AnimationTrigger =
  | 'onMount' // Animate when component mounts
  | 'onScroll' // Animate when scrolled into view
  | 'onHover' // Animate on hover
  | 'manual'; // Manual control via props

/**
 * Own props of AnimatedSection (independent of the rendered element type).
 */
export interface AnimatedSectionOwnProps {
  /**
   * Animation type
   * @default 'fadeUp'
   */
  animation?: AnimationType;

  /**
   * Animation trigger
   * @default 'onScroll'
   */
  trigger?: AnimationTrigger;

  /**
   * Animation delay in milliseconds (clamped to the configured min/max)
   * @default 0
   */
  delay?: number;

  /**
   * Animation duration in milliseconds (clamped to the configured min/max)
   * @default 700
   */
  duration?: number;

  /**
   * Threshold for scroll trigger (0-1)
   * @default 0.1
   */
  threshold?: number;

  /**
   * Manual control - force animation
   */
  animate?: boolean;

  /**
   * Callback when animation starts
   *
   * Under React StrictMode in development, mount-triggered animations may
   * invoke this twice because effects are double-invoked; `onAnimationComplete`
   * still fires once.
   */
  onAnimationStart?: () => void;

  /**
   * Callback when animation completes
   */
  onAnimationComplete?: () => void;

  /**
   * Stagger delay in milliseconds applied to direct DOM-element children only
   * (each child gets `index * stagger`). Fragments and custom components are
   * skipped safely because their rendered DOM is not owned by this component.
   * Ignored when `animation="none"`.
   * @default 0
   */
  stagger?: number;

  /**
   * Content rendered inside the animated element
   */
  children?: ReactNode;
}

/**
 * AnimatedSection props — generic over the root element type via `as`.
 *
 * @template C - Root element/component type (defaults to 'div')
 */
export type AnimatedSectionProps<C extends ElementType = 'div'> = AnimatedSectionOwnProps &
  Omit<ComponentPropsWithoutRef<C>, keyof AnimatedSectionOwnProps | 'as'> & {
    /**
     * HTML element type or custom component to render
     * @default 'div'
     */
    as?: C;
  };

/**
 * Public polymorphic component type with ref resolved from `as`.
 */
export type AnimatedSectionComponent = (<C extends ElementType = 'div'>(
  props: AnimatedSectionProps<C> & { ref?: ForwardedRef<ComponentRef<C>> }
) => ReactElement) & {
  displayName?: string;
};
