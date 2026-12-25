import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useScrollAnimation, UseScrollAnimationOptions } from './useScrollAnimation';

// Mock IntersectionObserver with instance tracking
class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  callback: (entries: IntersectionObserverEntry[]) => void;

  constructor(callback: (entries: IntersectionObserverEntry[]) => void) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  trigger(entries: IntersectionObserverEntry[]) {
    this.callback(entries);
  }
}

describe('useScrollAnimation', () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** Helper: attach a real DOM element to the hook's ref and re-render to trigger observer setup */
  function attachRefAndRerender(
    hookResult: { current: { ref: { current: HTMLElement | null } } },
    rerender: (props: UseScrollAnimationOptions) => void,
    props: UseScrollAnimationOptions
  ) {
    // eslint-disable-next-line no-param-reassign
    hookResult.current.ref.current = document.createElement('div');
    rerender({ ...props, threshold: 0.2 });
  }

  it('returns ref and initial state', () => {
    const { result } = renderHook(() => useScrollAnimation());

    expect(result.current.ref).toBeDefined();
    expect(result.current.isVisible).toBe(false);
    expect(result.current.hasAnimated).toBe(false);
    expect(result.current.isAnimating).toBe(false);
  });

  it('has triggerAnimation and resetAnimation methods', () => {
    const { result } = renderHook(() => useScrollAnimation());

    expect(result.current.triggerAnimation).toBeInstanceOf(Function);
    expect(result.current.resetAnimation).toBeInstanceOf(Function);
  });

  it('triggers animation and completes after duration', () => {
    const { result } = renderHook(() =>
      useScrollAnimation({ triggerOnce: true, delay: 0, duration: 700 })
    );

    act(() => {
      result.current.triggerAnimation();
    });

    // Fast-forward duration
    act(() => {
      vi.advanceTimersByTime(700);
    });

    expect(result.current.hasAnimated).toBe(true);
  });

  it('respects delay option', () => {
    const { result } = renderHook(() =>
      useScrollAnimation({ delay: 500, duration: 300, triggerOnce: true })
    );

    act(() => {
      result.current.triggerAnimation();
    });

    // After delay + duration
    act(() => {
      vi.advanceTimersByTime(800);
    });

    expect(result.current.hasAnimated).toBe(true);
  });

  it('respects duration option', () => {
    const { result } = renderHook(() => useScrollAnimation({ duration: 1000, triggerOnce: true }));

    act(() => {
      result.current.triggerAnimation();
    });

    // During animation
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.isAnimating).toBe(true);

    // After duration
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(result.current.isAnimating).toBe(false);
  });

  it('triggers only once when triggerOnce is true', () => {
    const { result } = renderHook(() => useScrollAnimation({ triggerOnce: true }));

    act(() => {
      result.current.triggerAnimation();
    });
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(result.current.hasAnimated).toBe(true);

    // Try to trigger again
    act(() => {
      result.current.triggerAnimation();
    });
    expect(result.current.hasAnimated).toBe(true); // Should not change
  });

  it('does not set hasAnimated when triggerOnce is false', () => {
    const { result } = renderHook(() => useScrollAnimation({ triggerOnce: false }));

    act(() => {
      result.current.triggerAnimation();
    });
    act(() => {
      vi.advanceTimersByTime(700);
    });

    expect(result.current.hasAnimated).toBe(false);
    expect(result.current.isVisible).toBe(true);
  });

  it('can reset animation state', () => {
    const { result } = renderHook(() => useScrollAnimation({ triggerOnce: false }));

    act(() => {
      result.current.triggerAnimation();
    });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.isVisible).toBe(true);

    act(() => {
      result.current.resetAnimation();
    });
    expect(result.current.isVisible).toBe(false);
    expect(result.current.isAnimating).toBe(false);
  });

  it('calls onAnimationStart callback', () => {
    const onStart = vi.fn();
    const { result } = renderHook(() => useScrollAnimation({ onAnimationStart: onStart }));

    act(() => {
      result.current.triggerAnimation();
    });
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('calls onAnimationComplete callback', () => {
    const onComplete = vi.fn();
    const { result } = renderHook(() => useScrollAnimation({ onAnimationComplete: onComplete }));

    act(() => {
      result.current.triggerAnimation();
    });
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('validates threshold (0-1)', () => {
    // Should not throw with invalid threshold
    expect(() => renderHook(() => useScrollAnimation({ threshold: -1 }))).not.toThrow();
    expect(() => renderHook(() => useScrollAnimation({ threshold: 2 }))).not.toThrow();
  });

  it('respects disabled option (no scroll trigger)', () => {
    const { result } = renderHook(() => useScrollAnimation({ disabled: true }));

    // disabled=true prevents IntersectionObserver setup
    // but manual triggerAnimation still works
    expect(result.current.ref).toBeDefined();

    // Manual trigger should still work
    act(() => {
      result.current.triggerAnimation();
    });
    act(() => {
      vi.advanceTimersByTime(700);
    });

    expect(result.current.isVisible).toBe(true);
  });

  // ============================================
  // Debounce Behavior Tests
  // ============================================
  describe('debounce behavior', () => {
    it('debounces rapid intersection events', () => {
      const onAnimationStart = vi.fn();

      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        {
          initialProps: {
            delay: 0,
            duration: 300,
            debounceDelay: 200,
            onAnimationStart,
          } as UseScrollAnimationOptions,
        }
      );

      attachRefAndRerender(result, rerender, {
        delay: 0,
        duration: 300,
        debounceDelay: 200,
        onAnimationStart,
      });

      const observer = MockIntersectionObserver.instances[0];
      expect(observer).toBeDefined();

      // Fire rapid intersection events
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });

      // Should NOT have fired yet (debounce delay is 200ms)
      expect(onAnimationStart).not.toHaveBeenCalled();

      // Advance past debounce delay
      act(() => {
        vi.advanceTimersByTime(200);
      });

      // Should have fired exactly once
      expect(onAnimationStart).toHaveBeenCalledTimes(1);
    });

    it('respects custom debounceDelay option', () => {
      const onAnimationStart = vi.fn();

      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        {
          initialProps: {
            delay: 0,
            duration: 300,
            debounceDelay: 500,
            onAnimationStart,
          } as UseScrollAnimationOptions,
        }
      );

      attachRefAndRerender(result, rerender, {
        delay: 0,
        duration: 300,
        debounceDelay: 500,
        onAnimationStart,
      });

      const observer = MockIntersectionObserver.instances[0];

      // Single intersection event
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });

      // After 200ms — should NOT have fired (debounceDelay is 500ms)
      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(onAnimationStart).not.toHaveBeenCalled();

      // After another 300ms (500ms total) — should fire
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(onAnimationStart).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================
  // Observer Stability Tests
  // ============================================
  describe('observer stability', () => {
    it('does not recreate observer when hasAnimated becomes true', () => {
      const onAnimationStart = vi.fn();

      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        {
          initialProps: {
            triggerOnce: true,
            duration: 300,
            debounceDelay: 100,
            onAnimationStart,
          } as UseScrollAnimationOptions,
        }
      );

      attachRefAndRerender(result, rerender, {
        triggerOnce: true,
        duration: 300,
        debounceDelay: 100,
        onAnimationStart,
      });

      const observer = MockIntersectionObserver.instances[0];
      expect(observer).toBeDefined();

      const disconnectSpy = observer?.disconnect;

      // Trigger intersection → animation starts
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });

      // Advance past debounce delay
      act(() => {
        vi.advanceTimersByTime(100);
      });

      expect(onAnimationStart).toHaveBeenCalledTimes(1);

      // Advance past animation duration → hasAnimated becomes true
      act(() => {
        vi.advanceTimersByTime(300);
      });

      // Observer should NOT have been disconnected when hasAnimated changed
      expect(disconnectSpy).not.toHaveBeenCalled();

      // Fire another intersection (should be ignored due to hasAnimated)
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });

      act(() => {
        vi.advanceTimersByTime(100);
      });

      // Animation should still have been called only once
      expect(onAnimationStart).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================
  // Delay Semantics (all triggers)
  // ============================================
  describe('delay semantics', () => {
    it('triggerAnimation waits for delay before starting', () => {
      const onStart = vi.fn();
      const onComplete = vi.fn();

      const { result } = renderHook(() =>
        useScrollAnimation({
          delay: 500,
          duration: 300,
          onAnimationStart: onStart,
          onAnimationComplete: onComplete,
        })
      );

      act(() => {
        result.current.triggerAnimation();
      });

      expect(result.current.isVisible).toBe(false);
      expect(result.current.isAnimating).toBe(false);
      expect(onStart).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(499);
      });
      expect(result.current.isVisible).toBe(false);
      expect(result.current.isAnimating).toBe(false);
      expect(onStart).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(result.current.isVisible).toBe(true);
      expect(result.current.isAnimating).toBe(true);
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onComplete).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(299);
      });
      expect(result.current.isAnimating).toBe(true);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(result.current.isAnimating).toBe(false);
      expect(result.current.hasAnimated).toBe(true);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it('ignores repeated triggerAnimation calls while delay or animation is pending', () => {
      const onStart = vi.fn();
      const { result } = renderHook(() =>
        useScrollAnimation({ delay: 300, duration: 300, onAnimationStart: onStart })
      );

      act(() => {
        result.current.triggerAnimation();
        result.current.triggerAnimation();
      });

      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(onStart).toHaveBeenCalledTimes(1);

      act(() => {
        result.current.triggerAnimation();
      });
      expect(onStart).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(result.current.hasAnimated).toBe(true);
    });
  });

  // ============================================
  // Cleanup Tests
  // ============================================
  describe('cleanup', () => {
    it('clears pending delay timer on unmount', () => {
      const onStart = vi.fn();
      const { result, unmount } = renderHook(() =>
        useScrollAnimation({ delay: 500, onAnimationStart: onStart })
      );

      act(() => {
        result.current.triggerAnimation();
      });
      expect(vi.getTimerCount()).toBeGreaterThan(0);

      unmount();
      expect(vi.getTimerCount()).toBe(0);

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(onStart).not.toHaveBeenCalled();
    });

    it('clears completion timer on unmount', () => {
      const onComplete = vi.fn();
      const { result, unmount } = renderHook(() =>
        useScrollAnimation({ duration: 500, onAnimationComplete: onComplete })
      );

      act(() => {
        result.current.triggerAnimation();
      });
      expect(vi.getTimerCount()).toBeGreaterThan(0);

      unmount();
      expect(vi.getTimerCount()).toBe(0);

      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(onComplete).not.toHaveBeenCalled();
    });

    it('clears pending debounce timer on unmount', () => {
      const onStart = vi.fn();
      const { result, rerender, unmount } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        {
          initialProps: {
            delay: 0,
            duration: 300,
            debounceDelay: 200,
            onAnimationStart: onStart,
          } as UseScrollAnimationOptions,
        }
      );

      attachRefAndRerender(result, rerender, {
        delay: 0,
        duration: 300,
        debounceDelay: 200,
        onAnimationStart: onStart,
      });

      const observer = MockIntersectionObserver.instances[0];
      expect(observer).toBeDefined();

      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });
      expect(vi.getTimerCount()).toBeGreaterThan(0);

      unmount();
      expect(vi.getTimerCount()).toBe(0);

      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(onStart).not.toHaveBeenCalled();
    });

    it('cancels pending debounce when debounceDelay changes', () => {
      const onStart = vi.fn();
      const props: UseScrollAnimationOptions = {
        delay: 0,
        duration: 300,
        debounceDelay: 200,
        onAnimationStart: onStart,
      };
      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        { initialProps: props }
      );

      attachRefAndRerender(result, rerender, props);

      const observer = MockIntersectionObserver.instances[0];
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });

      rerender({ ...props, threshold: 0.2, debounceDelay: 50 });
      act(() => {
        vi.advanceTimersByTime(300);
      });

      expect(onStart).not.toHaveBeenCalled();
    });

    it('clears fallback timer on unmount when IntersectionObserver throws', () => {
      class ThrowingIntersectionObserver {
        constructor() {
          throw new Error('IntersectionObserver unavailable');
        }
      }
      vi.stubGlobal('IntersectionObserver', ThrowingIntersectionObserver);

      const onStart = vi.fn();
      const { result, rerender, unmount } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        { initialProps: { onAnimationStart: onStart } as UseScrollAnimationOptions }
      );

      result.current.ref.current = document.createElement('div');
      rerender({ onAnimationStart: onStart, threshold: 0.2 });
      expect(vi.getTimerCount()).toBeGreaterThan(0);

      unmount();
      expect(vi.getTimerCount()).toBe(0);

      act(() => {
        vi.advanceTimersByTime(10);
      });
      expect(onStart).not.toHaveBeenCalled();
    });

    it('clears fallback timer when disabled changes', () => {
      class ThrowingIntersectionObserver {
        constructor() {
          throw new Error('IntersectionObserver unavailable');
        }
      }
      vi.stubGlobal('IntersectionObserver', ThrowingIntersectionObserver);

      const onStart = vi.fn();
      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        { initialProps: { onAnimationStart: onStart } as UseScrollAnimationOptions }
      );

      result.current.ref.current = document.createElement('div');
      rerender({ onAnimationStart: onStart, threshold: 0.2 });
      expect(vi.getTimerCount()).toBeGreaterThan(0);

      rerender({ onAnimationStart: onStart, threshold: 0.2, disabled: true });
      expect(vi.getTimerCount()).toBe(0);

      act(() => {
        vi.advanceTimersByTime(10);
      });
      expect(onStart).not.toHaveBeenCalled();
    });

    it('does not create observer when disabled', () => {
      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        { initialProps: { disabled: true } as UseScrollAnimationOptions }
      );

      result.current.ref.current = document.createElement('div');
      rerender({ disabled: true, threshold: 0.2 });

      expect(MockIntersectionObserver.instances).toHaveLength(0);
    });
  });

  // ============================================
  // IntersectionObserver fallback
  // ============================================
  describe('IntersectionObserver fallback', () => {
    it('honors delay and does not replay after completion when the observer throws', () => {
      class ThrowingIntersectionObserver {
        constructor() {
          throw new Error('IntersectionObserver unavailable');
        }
      }
      vi.stubGlobal('IntersectionObserver', ThrowingIntersectionObserver);

      const onStart = vi.fn();
      const onComplete = vi.fn();
      const baseProps: UseScrollAnimationOptions = {
        triggerOnce: true,
        delay: 300,
        duration: 400,
        onAnimationStart: onStart,
        onAnimationComplete: onComplete,
      };

      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        { initialProps: baseProps }
      );

      result.current.ref.current = document.createElement('div');
      rerender({ ...baseProps, threshold: 0.2 });

      // Fallback timeout fires on the next tick, then waits for the configured delay
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(onStart).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(299);
      });
      expect(onStart).not.toHaveBeenCalled();
      expect(result.current.isVisible).toBe(false);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(result.current.isAnimating).toBe(true);

      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(result.current.isAnimating).toBe(false);
      expect(result.current.hasAnimated).toBe(true);
      expect(result.current.isVisible).toBe(true);

      // Effect rerun (threshold change) must not replay the completed animation
      rerender({ ...baseProps, threshold: 0.3 });
      act(() => {
        vi.advanceTimersByTime(10);
      });
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================
  // Intersection Semantics
  // ============================================
  describe('intersection semantics', () => {
    it('unobserves the element on intersecting when triggerOnce is true', () => {
      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        {
          initialProps: {
            triggerOnce: true,
            debounceDelay: 100,
          } as UseScrollAnimationOptions,
        }
      );

      const element = document.createElement('div');
      result.current.ref.current = element;
      rerender({ triggerOnce: true, debounceDelay: 100, threshold: 0.2 });

      const observer = MockIntersectionObserver.instances[0];
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });
      act(() => {
        vi.advanceTimersByTime(100);
      });

      expect(observer?.unobserve).toHaveBeenCalledWith(element);
    });

    it('handles repeat intersections and cancels pending delay when triggerOnce is false', () => {
      const onStart = vi.fn();
      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        {
          initialProps: {
            triggerOnce: false,
            delay: 300,
            duration: 200,
            debounceDelay: 100,
            onAnimationStart: onStart,
          } as UseScrollAnimationOptions,
        }
      );

      result.current.ref.current = document.createElement('div');
      rerender({
        triggerOnce: false,
        delay: 300,
        duration: 200,
        debounceDelay: 100,
        onAnimationStart: onStart,
        threshold: 0.2,
      });

      const observer = MockIntersectionObserver.instances[0];
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(onStart).not.toHaveBeenCalled();
      expect(result.current.isVisible).toBe(false);

      // Another intersection while delay is pending must not schedule twice
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(onStart).not.toHaveBeenCalled();

      // Leaving viewport cancels pending delay and stays hidden
      act(() => {
        observer?.trigger([{ isIntersecting: false } as IntersectionObserverEntry]);
      });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(onStart).not.toHaveBeenCalled();
      expect(result.current.isVisible).toBe(false);

      // Re-entering viewport triggers the delayed animation
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });
      act(() => {
        vi.advanceTimersByTime(100 + 300);
      });
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(result.current.isVisible).toBe(true);
      expect(result.current.isAnimating).toBe(true);

      // Intersection during animation is ignored
      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(onStart).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(200);
      });
      expect(result.current.isAnimating).toBe(false);
      expect(result.current.isVisible).toBe(true);
    });
  });

  // ============================================
  // Latest Callbacks/Options Tests
  // ============================================
  describe('latest callbacks and options', () => {
    it('keeps observer and completion stable when callbacks and duration change mid-animation', () => {
      const start1 = vi.fn();
      const start2 = vi.fn();
      const complete1 = vi.fn();
      const complete2 = vi.fn();
      const baseProps: UseScrollAnimationOptions = {
        triggerOnce: true,
        duration: 700,
        debounceDelay: 100,
        onAnimationStart: start1,
        onAnimationComplete: complete1,
      };

      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        { initialProps: baseProps }
      );

      result.current.ref.current = document.createElement('div');
      rerender({ ...baseProps, threshold: 0.2 });

      const observer = MockIntersectionObserver.instances[0];
      expect(MockIntersectionObserver.instances).toHaveLength(1);

      act(() => {
        observer?.trigger([{ isIntersecting: true } as IntersectionObserverEntry]);
      });

      // Change callbacks and duration before the debounced handler starts animation
      rerender({
        ...baseProps,
        threshold: 0.2,
        duration: 300,
        onAnimationStart: start2,
        onAnimationComplete: complete2,
      });

      expect(MockIntersectionObserver.instances).toHaveLength(1);
      expect(observer?.disconnect).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(start2).toHaveBeenCalledTimes(1);
      expect(start1).not.toHaveBeenCalled();
      expect(result.current.isAnimating).toBe(true);

      act(() => {
        vi.advanceTimersByTime(299);
      });
      expect(result.current.isAnimating).toBe(true);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(complete2).toHaveBeenCalledTimes(1);
      expect(complete1).not.toHaveBeenCalled();
      expect(result.current.isAnimating).toBe(false);
      expect(result.current.hasAnimated).toBe(true);
    });

    it('uses latest completion callback even when it changes mid-animation', () => {
      const complete1 = vi.fn();
      const complete2 = vi.fn();
      const baseProps: UseScrollAnimationOptions = {
        duration: 500,
        debounceDelay: 0,
        onAnimationComplete: complete1,
      };

      const { result, rerender } = renderHook(
        (opts: UseScrollAnimationOptions) => useScrollAnimation(opts),
        { initialProps: baseProps }
      );

      act(() => {
        result.current.triggerAnimation();
      });
      expect(result.current.isAnimating).toBe(true);

      rerender({ ...baseProps, onAnimationComplete: complete2 });

      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(complete2).toHaveBeenCalledTimes(1);
      expect(complete1).not.toHaveBeenCalled();
      expect(result.current.isAnimating).toBe(false);
    });
  });
});
