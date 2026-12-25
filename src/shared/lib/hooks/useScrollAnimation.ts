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

type TimerRef = { current: ReturnType<typeof setTimeout> | null };

const clearTimer = (timerRef: TimerRef) => {
  const target = timerRef;
  if (target.current !== null) {
    clearTimeout(target.current);
    target.current = null;
  }
};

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

  const optionsRef = useRef({
    delay,
    duration,
    triggerOnce,
    onAnimationStart,
    onAnimationComplete,
  });
  useEffect(() => {
    optionsRef.current = { delay, duration, triggerOnce, onAnimationStart, onAnimationComplete };
  }, [delay, duration, triggerOnce, onAnimationStart, onAnimationComplete]);

  // Validate threshold (0-1), guarding non-finite values
  const validThreshold = Number.isFinite(threshold) ? Math.max(0, Math.min(1, threshold)) : 0.1;

  // Stable animation starter — reads latest duration/callbacks/triggerOnce via refs
  const startAnimation = useCallback(() => {
    clearTimer(delayTimeoutRef);
    clearTimer(animationTimeoutRef);

    setIsVisible(true);
    setIsAnimating(true);
    optionsRef.current.onAnimationStart?.();

    animationTimeoutRef.current = setTimeout(() => {
      animationTimeoutRef.current = null;
      setIsAnimating(false);
      const { triggerOnce: once, onAnimationComplete: onComplete } = optionsRef.current;
      onComplete?.();
      if (once) {
        hasAnimatedRef.current = true;
        setHasAnimated(true);
      }
    }, optionsRef.current.duration);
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

    if (optionsRef.current.delay > 0) {
      delayTimeoutRef.current = setTimeout(() => {
        delayTimeoutRef.current = null;
        startAnimation();
      }, optionsRef.current.delay);
      return;
    }

    startAnimation();
  }, [startAnimation]);

  // Manually trigger animation
  const triggerAnimation = scheduleAnimation;

  // Handle intersection — reads state/options from refs to avoid stale closures
  const handleIntersection = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (!entry) return;

      const { triggerOnce: once } = optionsRef.current;
      if (entry.isIntersecting && !hasAnimatedRef.current) {
        // Unobserve if triggerOnce is enabled
        if (once && elementRef.current && observerRef.current) {
          observerRef.current.unobserve(elementRef.current);
        }

        if (delayTimeoutRef.current === null && animationTimeoutRef.current === null) {
          scheduleAnimation();
        }
      } else if (!once && !entry.isIntersecting) {
        clearTimer(delayTimeoutRef);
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
        scheduleAnimation();
      }, 0);
    }

    return () => {
      if (fallbackTimeout !== null) {
        clearTimeout(fallbackTimeout);
        fallbackTimeout = null;
      }
      clearTimer(delayTimeoutRef);
      if (observerRef.current) {
        observerRef.current.disconnect();
        observerRef.current = null;
      }
    };
  }, [disabled, validThreshold, rootMargin, scheduleAnimation]);

  // Cleanup all timers, debounce and observer on unmount
  useEffect(() => {
    return () => {
      clearTimer(delayTimeoutRef);
      clearTimer(animationTimeoutRef);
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
    clearTimer(delayTimeoutRef);
    clearTimer(animationTimeoutRef);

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
