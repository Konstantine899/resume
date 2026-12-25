// ============================================
// useScrollAnimation Hook
// ============================================

import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { debounce, type DebouncedFunction } from '../utils/debounce';

export interface UseScrollAnimationOptions {
  /** Threshold for intersection (0-1) */
  threshold?: number;
  /** Root margin for intersection */
  rootMargin?: string;
  /** Delay before animation starts (ms) */
  delay?: number;
  /** Animation duration (ms) */
  duration?: number;
  /** Trigger only once */
  triggerOnce?: boolean;
  /** Disable animation */
  disabled?: boolean;
  /** Debounce delay for scroll handler (ms) */
  debounceDelay?: number;
  /** Callback when animation starts */
  onAnimationStart?: () => void;
  /** Callback when animation completes */
  onAnimationComplete?: () => void;
}

export interface UseScrollAnimationReturn {
  ref: RefObject<HTMLElement | null>;
  isVisible: boolean;
  hasAnimated: boolean;
  isAnimating: boolean;
  triggerAnimation: () => void;
  resetAnimation: () => void;
}

export const useScrollAnimation = ({
  threshold = 0.1,
  rootMargin = '0px 0px -50px 0px',
  delay = 0,
  duration = 700,
  triggerOnce = true,
  disabled = false,
  debounceDelay = 100,
  onAnimationStart,
  onAnimationComplete,
}: UseScrollAnimationOptions = {}): UseScrollAnimationReturn => {
  const [isVisible, setIsVisible] = useState(false);
  const [hasAnimated, setHasAnimated] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const elementRef = useRef<HTMLElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const delayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animationTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Refs for closure stability — mirror state and options so callbacks always
  // read the latest values instead of a stale closure capture
  const hasAnimatedRef = useRef(hasAnimated);
  useEffect(() => {
    hasAnimatedRef.current = hasAnimated;
  }, [hasAnimated]);

  const delayRef = useRef(delay);
  const durationRef = useRef(duration);
  const triggerOnceRef = useRef(triggerOnce);
  const onAnimationStartRef = useRef(onAnimationStart);
  const onAnimationCompleteRef = useRef(onAnimationComplete);

  useEffect(() => {
    delayRef.current = delay;
    durationRef.current = duration;
    triggerOnceRef.current = triggerOnce;
    onAnimationStartRef.current = onAnimationStart;
    onAnimationCompleteRef.current = onAnimationComplete;
  }, [delay, duration, triggerOnce, onAnimationStart, onAnimationComplete]);

  // Validate threshold (0-1), guarding non-finite values
  const validThreshold = Number.isFinite(threshold) ? Math.max(0, Math.min(1, threshold)) : 0.1;

  // Stable animation starter — reads latest duration/callbacks/triggerOnce via refs
  const startAnimation = useCallback(() => {
    if (delayTimeoutRef.current !== null) {
      clearTimeout(delayTimeoutRef.current);
      delayTimeoutRef.current = null;
    }
    if (animationTimeoutRef.current !== null) {
      clearTimeout(animationTimeoutRef.current);
      animationTimeoutRef.current = null;
    }

    setIsVisible(true);
    setIsAnimating(true);
    onAnimationStartRef.current?.();

    animationTimeoutRef.current = setTimeout(() => {
      animationTimeoutRef.current = null;
      setIsAnimating(false);
      onAnimationCompleteRef.current?.();
      if (triggerOnceRef.current) {
        hasAnimatedRef.current = true;
        setHasAnimated(true);
      }
    }, durationRef.current);
  }, []);

  // Honor delay for every trigger through a tracked timeout
  const scheduleAnimation = useCallback(() => {
    if (
      hasAnimatedRef.current ||
      delayTimeoutRef.current !== null ||
      animationTimeoutRef.current !== null
    ) {
      return;
    }

    if (delayRef.current > 0) {
      delayTimeoutRef.current = setTimeout(() => {
        delayTimeoutRef.current = null;
        startAnimation();
      }, delayRef.current);
      return;
    }

    startAnimation();
  }, [startAnimation]);

  // Manually trigger animation
  const triggerAnimation = useCallback(() => {
    scheduleAnimation();
  }, [scheduleAnimation]);

  // Handle intersection — reads state/options from refs to avoid stale closures
  const handleIntersection = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (!entry) return;

      if (entry.isIntersecting && !hasAnimatedRef.current) {
        // Unobserve if triggerOnce is enabled
        if (triggerOnceRef.current && elementRef.current && observerRef.current) {
          observerRef.current.unobserve(elementRef.current);
        }

        if (delayTimeoutRef.current === null && animationTimeoutRef.current === null) {
          scheduleAnimation();
        }
      } else if (!triggerOnceRef.current && !entry.isIntersecting) {
        if (delayTimeoutRef.current !== null) {
          clearTimeout(delayTimeoutRef.current);
          delayTimeoutRef.current = null;
        }
        setIsVisible(false);
      }
    },
    [scheduleAnimation]
  );

  // Ref that always points to the latest handleIntersection
  const handleIntersectionRef = useRef(handleIntersection);
  useEffect(() => {
    handleIntersectionRef.current = handleIntersection;
  }, [handleIntersection]);

  // Create debounced handler ONCE per debounceDelay/disabled change.
  // The inner callback reads handleIntersectionRef.current so it always
  // uses the latest handler without recreating the debounced wrapper per render.
  const debouncedHandlerRef = useRef<DebouncedFunction<
    (entries: IntersectionObserverEntry[]) => void
  > | null>(null);

  useEffect(() => {
    if (disabled) {
      return;
    }

    const debounced = debounce((entries: IntersectionObserverEntry[]) => {
      handleIntersectionRef.current(entries);
    }, debounceDelay);
    debouncedHandlerRef.current = debounced;

    return () => {
      debounced.cancel();
      if (debouncedHandlerRef.current === debounced) {
        debouncedHandlerRef.current = null;
      }
    };
  }, [debounceDelay, disabled]);

  // Keep a stable ref to triggerAnimation for the observer fallback without
  // adding triggerAnimation to the observer effect dependency list.
  const triggerAnimationRef = useRef(triggerAnimation);
  useEffect(() => {
    triggerAnimationRef.current = triggerAnimation;
  }, [triggerAnimation]);

  // Initialize intersection observer with error handling
  useEffect(() => {
    if (disabled || !elementRef.current) {
      return;
    }

    let fallbackTimeout: ReturnType<typeof setTimeout> | null = null;

    try {
      observerRef.current = new IntersectionObserver(
        (entries) => debouncedHandlerRef.current?.(entries),
        {
          threshold: validThreshold,
          rootMargin,
        }
      );

      observerRef.current.observe(elementRef.current);
    } catch {
      // Fallback: trigger animation through the guarded, delay-aware path
      // without observer (async to avoid cascading renders)
      fallbackTimeout = setTimeout(() => {
        fallbackTimeout = null;
        triggerAnimationRef.current();
      }, 0);
    }

    return () => {
      if (fallbackTimeout !== null) {
        clearTimeout(fallbackTimeout);
        fallbackTimeout = null;
      }
      if (delayTimeoutRef.current !== null) {
        clearTimeout(delayTimeoutRef.current);
        delayTimeoutRef.current = null;
      }
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };
  }, [disabled, validThreshold, rootMargin]);

  // Cleanup all timers, debounce and observer on unmount
  useEffect(() => {
    return () => {
      if (delayTimeoutRef.current !== null) {
        clearTimeout(delayTimeoutRef.current);
        delayTimeoutRef.current = null;
      }
      if (animationTimeoutRef.current !== null) {
        clearTimeout(animationTimeoutRef.current);
        animationTimeoutRef.current = null;
      }
      // A StrictMode effect replay must be able to restart the animation
      debouncedHandlerRef.current?.cancel();
      debouncedHandlerRef.current = null;
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };
  }, []);

  // Reset animation state
  const resetAnimation = useCallback(() => {
    if (delayTimeoutRef.current !== null) {
      clearTimeout(delayTimeoutRef.current);
      delayTimeoutRef.current = null;
    }
    if (animationTimeoutRef.current !== null) {
      clearTimeout(animationTimeoutRef.current);
      animationTimeoutRef.current = null;
    }

    hasAnimatedRef.current = false;
    setIsVisible(false);
    setHasAnimated(false);
    setIsAnimating(false);
  }, []);

  return {
    ref: elementRef,
    isVisible,
    hasAnimated,
    isAnimating,
    triggerAnimation,
    resetAnimation,
  };
};
