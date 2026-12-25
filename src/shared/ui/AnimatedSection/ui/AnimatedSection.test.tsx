// ============================================
// AnimatedSection Component Tests
// ============================================

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import {
  createRef,
  Fragment,
  StrictMode,
  type CSSProperties,
  type ComponentType,
  type ReactNode,
} from 'react';
import { readFileSync } from 'node:fs';
import { AnimatedSection } from './AnimatedSection';
import { ANIMATION_CONSTANTS } from '../model/constants';
import styles from './AnimatedSection.module.scss';

// Mock IntersectionObserver with instance/options tracking
class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];

  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  options: IntersectionObserverInit | undefined;
  callback: (entries: IntersectionObserverEntry[]) => void;

  constructor(
    callback: (entries: IntersectionObserverEntry[]) => void,
    options?: IntersectionObserverInit
  ) {
    this.callback = callback;
    this.options = options;
    MockIntersectionObserver.instances.push(this);
  }

  trigger(entries: IntersectionObserverEntry[]) {
    this.callback(entries);
  }
}

const entries = (isIntersecting: boolean): IntersectionObserverEntry[] => [
  { isIntersecting } as IntersectionObserverEntry,
];

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

// Loose cast used only for runtime checks of callers passing arbitrary data-* props
type LooseProps = Record<string, unknown> & { children?: ReactNode };
const LooseAnimatedSection = AnimatedSection as unknown as ComponentType<LooseProps>;

const readScss = (relativePath: string): string =>
  readFileSync(new URL(relativePath, import.meta.url), 'utf-8');

const extractBalancedBlock = (source: string, startIndex: number): string => {
  const openIndex = source.indexOf('{', startIndex);
  if (openIndex === -1) {
    throw new Error('Expected an opening brace after start index');
  }
  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    if (source[index] === '{') {
      depth += 1;
    } else if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openIndex, index + 1);
      }
    }
  }
  throw new Error('Unbalanced block in SCSS');
};

const ANIMATED_SECTION_SCSS = readScss('./AnimatedSection.module.scss');
const STAGGER_CLASS = styles.staggerChild ?? 'staggerChild-missing';

describe('AnimatedSection', () => {
  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    vi.useFakeTimers();
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // ============================================
  // Basic Rendering Tests
  // ============================================
  describe('rendering', () => {
    it('renders children', () => {
      render(
        <AnimatedSection>
          <div data-testid="content">Test Content</div>
        </AnimatedSection>
      );

      expect(screen.getByTestId('content')).toBeInTheDocument();
    });

    it('applies animatedSection base class', () => {
      const { container } = render(<AnimatedSection>Content</AnimatedSection>);

      expect(container.firstChild).toHaveClass(styles.animatedSection ?? '');
    });

    it('applies animation class', () => {
      const { container } = render(<AnimatedSection animation="fadeUp">Content</AnimatedSection>);

      expect(container.firstChild).toHaveClass(styles.fadeUp ?? '');
    });

    it('applies custom className', () => {
      const { container } = render(
        <AnimatedSection className="custom-class">Content</AnimatedSection>
      );

      expect(container.firstChild).toHaveClass('custom-class');
    });

    it('supports as prop (polymorphic)', () => {
      const { container } = render(<AnimatedSection as="section">Content</AnimatedSection>);

      expect((container.firstChild as HTMLElement).tagName).toBe('SECTION');
    });

    it('supports polymorphic anchor props (as="a" + href)', () => {
      const { container } = render(
        <AnimatedSection as="a" href="/details">
          Details
        </AnimatedSection>
      );

      const root = container.firstChild as HTMLAnchorElement;
      expect(root.tagName).toBe('A');
      expect(root).toHaveAttribute('href', '/details');
    });

    it('renders with default data-testid', () => {
      render(<AnimatedSection>Content</AnimatedSection>);

      expect(screen.getByTestId('animated-section')).toBeInTheDocument();
    });

    it('allows overriding data-testid', () => {
      render(<AnimatedSection data-testid="custom-section">Content</AnimatedSection>);

      expect(screen.getByTestId('custom-section')).toBeInTheDocument();
      expect(screen.queryByTestId('animated-section')).not.toBeInTheDocument();
    });

    it('passes through arbitrary DOM attributes', () => {
      const { container } = render(
        <AnimatedSection id="about" title="About section">
          Content
        </AnimatedSection>
      );

      const root = container.firstChild as HTMLElement;
      expect(root).toHaveAttribute('id', 'about');
      expect(root).toHaveAttribute('title', 'About section');
    });

    it('applies hidden data-state initially', () => {
      const { container } = render(<AnimatedSection>Content</AnimatedSection>);

      expect(container.firstChild).toHaveAttribute('data-state', 'hidden');
    });

    it('does not let caller data-state override the internal state', () => {
      const { container } = render(
        <LooseAnimatedSection trigger="manual" animate={false} data-state="visible">
          Content
        </LooseAnimatedSection>
      );

      expect(container.firstChild).toHaveAttribute('data-state', 'hidden');
    });

    it('renders a custom component via as prop', () => {
      const Custom = ({ children }: { children?: ReactNode }) => <article>{children}</article>;
      const { container } = render(<AnimatedSection as={Custom}>Content</AnimatedSection>);
      expect((container.firstChild as HTMLElement).tagName).toBe('ARTICLE');
    });
  });

  // ============================================
  // Animation / Data-State Tests
  // ============================================
  describe('animation and data-state', () => {
    it('applies inline styles for delay and duration', () => {
      const { container } = render(
        <AnimatedSection delay={500} duration={1000}>
          Content
        </AnimatedSection>
      );

      const element = container.firstChild as HTMLElement;
      expect(element.style.getPropertyValue('--animation-delay')).toBe('500ms');
      expect(element.style.getPropertyValue('--animation-duration')).toBe('1000ms');
    });

    it('uses default delay and duration from constants', () => {
      const { container } = render(<AnimatedSection>Content</AnimatedSection>);

      const element = container.firstChild as HTMLElement;
      expect(element.style.getPropertyValue('--animation-delay')).toBe(
        `${ANIMATION_CONSTANTS.DEFAULT_DELAY}ms`
      );
      expect(element.style.getPropertyValue('--animation-duration')).toBe(
        `${ANIMATION_CONSTANTS.DEFAULT_DURATION}ms`
      );
    });

    it('merges caller style with authoritative animation CSS variables', () => {
      const callerStyle = {
        color: 'red',
        '--caller-token': 'kept',
        '--animation-delay': '999ms',
        '--animation-duration': '1ms',
      } as CSSProperties;

      const { container } = render(
        <AnimatedSection style={callerStyle} delay={500} duration={1000}>
          Content
        </AnimatedSection>
      );

      const element = container.firstChild as HTMLElement;
      expect(element.style.getPropertyValue('--caller-token')).toBe('kept');
      expect(element.style.getPropertyValue('--animation-delay')).toBe('500ms');
      expect(element.style.getPropertyValue('--animation-duration')).toBe('1000ms');
    });

    it('transitions data-state hidden -> animating -> visible for manual trigger', () => {
      const { container } = render(
        <AnimatedSection trigger="manual" animate={true} duration={700}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(element).toHaveAttribute('data-state', 'animating');
      expect(element).toHaveClass(styles.animating ?? '');

      advance(700);

      expect(element).toHaveAttribute('data-state', 'visible');
      expect(element).toHaveClass(styles.visible ?? '');
      expect(element).not.toHaveClass(styles.animating ?? '');
    });

    it('resets and replays manual animation when animate toggles', () => {
      const { container, rerender } = render(
        <AnimatedSection trigger="manual" animate={true} duration={700}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;
      advance(700);
      expect(element).toHaveAttribute('data-state', 'visible');

      rerender(
        <AnimatedSection trigger="manual" animate={false} duration={700}>
          Content
        </AnimatedSection>
      );
      expect(element).toHaveAttribute('data-state', 'hidden');
      expect(element).not.toHaveClass(styles.visible ?? '');

      rerender(
        <AnimatedSection trigger="manual" animate={true} duration={700}>
          Content
        </AnimatedSection>
      );
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(700);
      expect(element).toHaveAttribute('data-state', 'visible');
    });

    it('resets a manual animation that completes after animate was turned off', () => {
      const onComplete = vi.fn();
      const { container, rerender } = render(
        <AnimatedSection
          trigger="manual"
          animate={true}
          duration={700}
          onAnimationComplete={onComplete}
        >
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      rerender(
        <AnimatedSection
          trigger="manual"
          animate={false}
          duration={700}
          onAnimationComplete={onComplete}
        >
          Content
        </AnimatedSection>
      );
      advance(700);

      expect(element).toHaveAttribute('data-state', 'hidden');
      expect(element).not.toHaveClass(styles.visible ?? '');
      expect(onComplete).not.toHaveBeenCalled();
    });

    it('cancels a pending manual delay animation when animate turns false before the delay elapses', () => {
      const onStart = vi.fn();
      const onComplete = vi.fn();
      const { container, rerender } = render(
        <AnimatedSection
          trigger="manual"
          animate={true}
          delay={300}
          duration={400}
          onAnimationStart={onStart}
          onAnimationComplete={onComplete}
        >
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(element).toHaveAttribute('data-state', 'hidden');
      expect(onStart).not.toHaveBeenCalled();

      rerender(
        <AnimatedSection
          trigger="manual"
          animate={false}
          delay={300}
          duration={400}
          onAnimationStart={onStart}
          onAnimationComplete={onComplete}
        >
          Content
        </AnimatedSection>
      );

      expect(element).toHaveAttribute('data-state', 'hidden');
      advance(299);
      expect(element).toHaveAttribute('data-state', 'hidden');
      advance(1);
      expect(element).toHaveAttribute('data-state', 'hidden');
      expect(element).not.toHaveClass(styles.animating ?? '');
      advance(400);
      expect(element).toHaveAttribute('data-state', 'hidden');
      expect(onStart).not.toHaveBeenCalled();
      expect(onComplete).not.toHaveBeenCalled();
    });

    it('resets mid-animation when manual animate turns false without extra callbacks', () => {
      const onStart = vi.fn();
      const onComplete = vi.fn();
      const { container, rerender } = render(
        <AnimatedSection
          trigger="manual"
          animate={true}
          duration={700}
          onAnimationStart={onStart}
          onAnimationComplete={onComplete}
        >
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      advance(300);
      expect(element).toHaveAttribute('data-state', 'animating');
      expect(onStart).toHaveBeenCalledTimes(1);

      rerender(
        <AnimatedSection
          trigger="manual"
          animate={false}
          duration={700}
          onAnimationStart={onStart}
          onAnimationComplete={onComplete}
        >
          Content
        </AnimatedSection>
      );

      expect(element).toHaveAttribute('data-state', 'hidden');
      expect(element).not.toHaveClass(styles.animating ?? '');
      expect(element).not.toHaveClass(styles.visible ?? '');

      advance(1000);
      expect(element).toHaveAttribute('data-state', 'hidden');
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onComplete).not.toHaveBeenCalled();
    });
  });

  // ============================================
  // Callback Tests
  // ============================================
  describe('callbacks', () => {
    it('calls onAnimationStart callback with manual trigger', () => {
      const onStart = vi.fn();
      render(
        <AnimatedSection trigger="manual" animate={true} onAnimationStart={onStart}>
          Content
        </AnimatedSection>
      );

      expect(onStart).toHaveBeenCalledTimes(1);
    });

    it('calls onAnimationComplete callback', () => {
      const onComplete = vi.fn();
      render(
        <AnimatedSection trigger="manual" animate={true} onAnimationComplete={onComplete}>
          Content
        </AnimatedSection>
      );

      advance(700);
      expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it('calls latest callbacks without recreating observer when props change mid-animation', () => {
      const onComplete1 = vi.fn();
      const onComplete2 = vi.fn();
      const { container, rerender } = render(
        <AnimatedSection trigger="onScroll" duration={700} onAnimationComplete={onComplete1}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;
      const observer = MockIntersectionObserver.instances[0];

      act(() => {
        observer?.trigger(entries(true));
      });
      advance(100);
      expect(element).toHaveAttribute('data-state', 'animating');

      rerender(
        <AnimatedSection trigger="onScroll" duration={300} onAnimationComplete={onComplete2}>
          Content
        </AnimatedSection>
      );

      expect(MockIntersectionObserver.instances).toHaveLength(1);
      expect(observer?.disconnect).not.toHaveBeenCalled();

      advance(699);
      expect(element).toHaveAttribute('data-state', 'animating');
      expect(onComplete2).not.toHaveBeenCalled();

      advance(1);
      expect(onComplete2).toHaveBeenCalledTimes(1);
      expect(onComplete1).not.toHaveBeenCalled();
      expect(element).toHaveAttribute('data-state', 'visible');
      expect(element).not.toHaveClass(styles.animating ?? '');
    });
  });

  // ============================================
  // Trigger Tests
  // ============================================
  describe('triggers', () => {
    it('creates observer only for onScroll', () => {
      const { unmount } = render(<AnimatedSection trigger="onScroll">Content</AnimatedSection>);
      expect(MockIntersectionObserver.instances).toHaveLength(1);
      const observer = MockIntersectionObserver.instances[0];
      expect(observer?.observe).toHaveBeenCalledTimes(1);
      unmount();

      MockIntersectionObserver.instances = [];
      const mount = render(<AnimatedSection trigger="onMount">Content</AnimatedSection>);
      expect(MockIntersectionObserver.instances).toHaveLength(0);
      mount.unmount();

      const hover = render(<AnimatedSection trigger="onHover">Content</AnimatedSection>);
      expect(MockIntersectionObserver.instances).toHaveLength(0);
      hover.unmount();

      const manual = render(
        <AnimatedSection trigger="manual" animate={false}>
          Content
        </AnimatedSection>
      );
      expect(MockIntersectionObserver.instances).toHaveLength(0);
      manual.unmount();

      const manualActive = render(
        <AnimatedSection trigger="manual" animate={true}>
          Content
        </AnimatedSection>
      );
      expect(MockIntersectionObserver.instances).toHaveLength(0);
      manualActive.unmount();
    });

    it('triggers onMount via effect without an observer', () => {
      const onStart = vi.fn();
      const { container } = render(
        <AnimatedSection trigger="onMount" duration={700} onAnimationStart={onStart}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(MockIntersectionObserver.instances).toHaveLength(0);
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(700);
      expect(element).toHaveAttribute('data-state', 'visible');
    });

    it('triggers onScroll via mock intersection and completes', () => {
      const { container } = render(
        <AnimatedSection trigger="onScroll" duration={700}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;
      const observer = MockIntersectionObserver.instances[0];
      expect(observer?.observe).toHaveBeenCalledWith(element);

      act(() => {
        observer?.trigger(entries(true));
      });
      expect(element).toHaveAttribute('data-state', 'hidden');

      advance(99);
      expect(element).toHaveAttribute('data-state', 'hidden');

      advance(1);
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(700);
      expect(element).toHaveAttribute('data-state', 'visible');
    });

    it('triggers onHover on mouseEnter once per mount without an observer', () => {
      const onStart = vi.fn();
      const { container } = render(
        <AnimatedSection trigger="onHover" duration={700} onAnimationStart={onStart}>
          <span>Hover me</span>
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(MockIntersectionObserver.instances).toHaveLength(0);
      expect(element).toHaveAttribute('data-state', 'hidden');

      fireEvent.mouseEnter(element);
      expect(element).toHaveAttribute('data-state', 'animating');
      expect(onStart).toHaveBeenCalledTimes(1);

      advance(700);
      expect(element).toHaveAttribute('data-state', 'visible');

      fireEvent.mouseEnter(element);
      expect(element).toHaveAttribute('data-state', 'visible');
      expect(onStart).toHaveBeenCalledTimes(1);
    });

    it('composes caller onMouseEnter with hover trigger', () => {
      const onMouseEnter = vi.fn();
      const { container } = render(
        <AnimatedSection trigger="onHover" onMouseEnter={onMouseEnter}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      fireEvent.mouseEnter(element);

      expect(onMouseEnter).toHaveBeenCalledTimes(1);
      expect(element).toHaveAttribute('data-state', 'animating');
    });

    it('handles manual trigger regardless of observer being disabled', () => {
      const { container, rerender } = render(
        <AnimatedSection trigger="manual" animate={false}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;
      expect(MockIntersectionObserver.instances).toHaveLength(0);
      expect(element).toHaveAttribute('data-state', 'hidden');

      rerender(
        <AnimatedSection trigger="manual" animate={true}>
          Content
        </AnimatedSection>
      );
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(700);
      expect(element).toHaveAttribute('data-state', 'visible');
    });
  });

  // ============================================
  // Delay Tests
  // ============================================
  describe('delay', () => {
    it('honors delay for onMount', () => {
      const { container } = render(
        <AnimatedSection trigger="onMount" delay={500} duration={300}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(element).toHaveAttribute('data-state', 'hidden');
      advance(499);
      expect(element).toHaveAttribute('data-state', 'hidden');

      advance(1);
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(299);
      expect(element).toHaveAttribute('data-state', 'animating');
      advance(1);
      expect(element).toHaveAttribute('data-state', 'visible');
    });

    it('honors delay for onHover', () => {
      const { container } = render(
        <AnimatedSection trigger="onHover" delay={300} duration={400}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      fireEvent.mouseEnter(element);
      expect(element).toHaveAttribute('data-state', 'hidden');
      advance(299);
      expect(element).toHaveAttribute('data-state', 'hidden');

      advance(1);
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(400);
      expect(element).toHaveAttribute('data-state', 'visible');
    });

    it('honors delay for manual trigger', () => {
      const { container } = render(
        <AnimatedSection trigger="manual" animate={true} delay={300} duration={400}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(element).toHaveAttribute('data-state', 'hidden');
      advance(299);
      expect(element).toHaveAttribute('data-state', 'hidden');

      advance(1);
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(400);
      expect(element).toHaveAttribute('data-state', 'visible');
    });

    it('honors delay for onScroll', () => {
      const { container } = render(
        <AnimatedSection trigger="onScroll" delay={300} duration={400}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;
      const observer = MockIntersectionObserver.instances[0];

      act(() => {
        observer?.trigger(entries(true));
      });
      advance(100);
      expect(element).toHaveAttribute('data-state', 'hidden');

      advance(299);
      expect(element).toHaveAttribute('data-state', 'hidden');

      advance(1);
      expect(element).toHaveAttribute('data-state', 'animating');

      advance(400);
      expect(element).toHaveAttribute('data-state', 'visible');
    });
  });

  // ============================================
  // Accessibility Tests
  // ============================================
  describe('accessibility', () => {
    it('has displayName', () => {
      expect(AnimatedSection.displayName).toBe('AnimatedSection');
    });

    it('never sets aria-hidden during or after animation and keeps focusable descendants accessible', () => {
      const { container } = render(
        <AnimatedSection trigger="manual" animate={true} duration={700}>
          <button type="button">Action</button>
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(element).not.toHaveAttribute('aria-hidden');
      expect(screen.getByRole('button', { name: 'Action' })).toBeInTheDocument();

      advance(700);
      expect(element).not.toHaveAttribute('aria-hidden');
      expect(screen.getByRole('button', { name: 'Action' })).toBeInTheDocument();
    });
  });

  // ============================================
  // forwardRef Tests
  // ============================================
  describe('forwardRef', () => {
    it('forwards ref to the underlying DOM element', () => {
      const ref = createRef<HTMLDivElement>();
      render(<AnimatedSection ref={ref}>Content</AnimatedSection>);
      expect(ref.current).toBeInstanceOf(HTMLElement);
    });

    it('forwards ref to custom element via as prop', () => {
      const ref = createRef<HTMLElement>();
      render(
        <AnimatedSection ref={ref} as="section">
          Content
        </AnimatedSection>
      );
      expect(ref.current).toBeInstanceOf(HTMLElement);
      expect(ref.current?.tagName).toBe('SECTION');
    });
  });

  // ============================================
  // Default Props Tests
  // ============================================
  describe('default props', () => {
    it('uses default animation (fadeUp)', () => {
      const { container } = render(<AnimatedSection>Content</AnimatedSection>);

      expect(container.firstChild).toHaveClass(styles.fadeUp ?? '');
    });

    it('uses default trigger (onScroll) and threshold (0.1)', () => {
      render(<AnimatedSection>Content</AnimatedSection>);

      expect(MockIntersectionObserver.instances).toHaveLength(1);
      const observer = MockIntersectionObserver.instances[0];
      expect(observer?.observe).toHaveBeenCalledTimes(1);
      expect(observer?.options?.threshold).toBe(ANIMATION_CONSTANTS.DEFAULT_THRESHOLD);
    });
  });

  // ============================================
  // Clamping / Normalization
  // ============================================
  describe('input clamping', () => {
    it('clamps duration and falls back for non-finite values', () => {
      const { container, rerender } = render(
        <AnimatedSection duration={10}>Content</AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(element.style.getPropertyValue('--animation-duration')).toBe(
        `${ANIMATION_CONSTANTS.MIN_DURATION}ms`
      );

      rerender(<AnimatedSection duration={999999}>Content</AnimatedSection>);
      expect(element.style.getPropertyValue('--animation-duration')).toBe(
        `${ANIMATION_CONSTANTS.MAX_DURATION}ms`
      );

      rerender(<AnimatedSection duration={Number.NaN}>Content</AnimatedSection>);
      expect(element.style.getPropertyValue('--animation-duration')).toBe(
        `${ANIMATION_CONSTANTS.DEFAULT_DURATION}ms`
      );
    });

    it('clamps delay and falls back for non-finite values', () => {
      const { container, rerender } = render(
        <AnimatedSection delay={-100}>Content</AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;

      expect(element.style.getPropertyValue('--animation-delay')).toBe(
        `${ANIMATION_CONSTANTS.MIN_DELAY}ms`
      );

      rerender(<AnimatedSection delay={999999}>Content</AnimatedSection>);
      expect(element.style.getPropertyValue('--animation-delay')).toBe(
        `${ANIMATION_CONSTANTS.MAX_DELAY}ms`
      );

      rerender(<AnimatedSection delay={Number.NaN}>Content</AnimatedSection>);
      expect(element.style.getPropertyValue('--animation-delay')).toBe(
        `${ANIMATION_CONSTANTS.DEFAULT_DELAY}ms`
      );
    });

    it('clamps threshold to 0-1 and falls back for non-finite values', () => {
      const { rerender } = render(<AnimatedSection threshold={-1}>Content</AnimatedSection>);
      expect(MockIntersectionObserver.instances[0]?.options?.threshold).toBe(0);

      rerender(<AnimatedSection threshold={5}>Content</AnimatedSection>);
      expect(
        MockIntersectionObserver.instances[MockIntersectionObserver.instances.length - 1]?.options
          ?.threshold
      ).toBe(1);

      rerender(<AnimatedSection threshold={Number.NaN}>Content</AnimatedSection>);
      expect(
        MockIntersectionObserver.instances[MockIntersectionObserver.instances.length - 1]?.options
          ?.threshold
      ).toBe(ANIMATION_CONSTANTS.DEFAULT_THRESHOLD);
    });
  });

  // ============================================
  // SR4: aria-hidden removed
  // ============================================
  describe('a11y aria-hidden removal (SR4)', () => {
    it('does not set aria-hidden during animation', () => {
      const { container } = render(
        <AnimatedSection trigger="manual" animate={true}>
          Content
        </AnimatedSection>
      );
      const element = container.firstChild as HTMLElement;
      expect(element).not.toHaveAttribute('aria-hidden');

      advance(700);
      expect(element).not.toHaveAttribute('aria-hidden');
    });
  });

  // ============================================
  // SR1: stagger
  // ============================================
  describe('stagger (SR1)', () => {
    it('applies incremental transition-delay to direct DOM children', () => {
      render(
        <AnimatedSection stagger={100}>
          <div data-testid="c1">A</div>
          <div data-testid="c2">B</div>
        </AnimatedSection>
      );
      expect(screen.getByTestId('c1').style.transitionDelay).toBe('0ms');
      expect(screen.getByTestId('c2').style.transitionDelay).toBe('100ms');
    });

    it('does not add the root delay to child stagger delays', () => {
      render(
        <AnimatedSection trigger="onMount" delay={500} stagger={100}>
          <div data-testid="c1">A</div>
          <div data-testid="c2">B</div>
        </AnimatedSection>
      );
      expect(screen.getByTestId('c1').style.transitionDelay).toBe('0ms');
      expect(screen.getByTestId('c2').style.transitionDelay).toBe('100ms');
    });

    it('preserves existing child transitionDelay and style', () => {
      render(
        <AnimatedSection trigger="onMount" stagger={100}>
          <div data-testid="c1" style={{ transitionDelay: '42ms', paddingTop: '4px' }}>
            A
          </div>
          <div data-testid="c2">B</div>
        </AnimatedSection>
      );
      const c1 = screen.getByTestId('c1');
      expect(c1.style.transitionDelay).toBe('42ms');
      expect(c1).toHaveStyle({ paddingTop: '4px' });
      expect(screen.getByTestId('c2').style.transitionDelay).toBe('100ms');
    });

    it('merges child className with the stagger class', () => {
      render(
        <AnimatedSection trigger="onMount" stagger={100}>
          <div data-testid="c1" className="child-class">
            A
          </div>
        </AnimatedSection>
      );
      const c1 = screen.getByTestId('c1');
      expect(c1).toHaveClass('child-class');
      expect(styles.staggerChild).toBeTruthy();
      expect(c1).toHaveClass(STAGGER_CLASS);
    });

    it('does not apply stagger styling when animation is none', () => {
      render(
        <AnimatedSection animation="none" stagger={100}>
          <div data-testid="c1">A</div>
          <div data-testid="c2">B</div>
        </AnimatedSection>
      );
      const c1 = screen.getByTestId('c1');
      expect(c1.style.transitionDelay).toBe('');
      expect(c1).not.toHaveClass(STAGGER_CLASS);
    });

    it('skips Fragments and custom components safely while styling direct DOM children', () => {
      const Custom = ({ children }: { children?: ReactNode }) => (
        <div data-testid="custom-wrapper">{children}</div>
      );

      render(
        <AnimatedSection trigger="manual" animate={true} stagger={100}>
          <Fragment>
            <div data-testid="frag-child">Frag</div>
          </Fragment>
          <Custom>
            <span data-testid="custom-child">Custom</span>
          </Custom>
          <div data-testid="plain-child">Plain</div>
        </AnimatedSection>
      );

      expect(screen.getByTestId('frag-child')).toBeInTheDocument();
      expect(screen.getByTestId('frag-child').style.transitionDelay).toBe('');
      expect(screen.getByTestId('custom-child')).toBeInTheDocument();
      expect(screen.getByTestId('custom-wrapper').style.transitionDelay).toBe('');
      expect(screen.getByTestId('plain-child').style.transitionDelay).toBe('200ms');
    });

    it.each([-50, Number.NaN, Number.POSITIVE_INFINITY])(
      'disables stagger for invalid value %s',
      (stagger) => {
        render(
          <AnimatedSection trigger="onMount" stagger={stagger}>
            <div data-testid="c1">A</div>
          </AnimatedSection>
        );
        const c1 = screen.getByTestId('c1');
        expect(c1.style.transitionDelay).toBe('');
        expect(c1).not.toHaveClass(STAGGER_CLASS);
      }
    );
  });

  // ============================================
  // SR5: reduced-motion (CSS-only) contract
  // ============================================
  describe('reduced-motion (SR5)', () => {
    it('renders children without crashing (a11y handled via CSS media query)', () => {
      render(
        <AnimatedSection>
          <span data-testid="rm">Reduced</span>
        </AnimatedSection>
      );
      expect(screen.getByTestId('rm')).toBeInTheDocument();
    });

    it('covers .staggerChild in the prefers-reduced-motion block', () => {
      const marker = '@media (prefers-reduced-motion: reduce)';
      const markerIndex = ANIMATED_SECTION_SCSS.indexOf(marker);
      expect(markerIndex).toBeGreaterThan(-1);

      const mediaBlock = extractBalancedBlock(ANIMATED_SECTION_SCSS, markerIndex);
      const staggerIndex = mediaBlock.indexOf('.staggerChild');
      expect(staggerIndex).toBeGreaterThan(-1);

      const staggerBlock = extractBalancedBlock(mediaBlock, staggerIndex);
      expect(staggerBlock).toMatch(/opacity:\s*1/);
      expect(staggerBlock).toMatch(/transform:\s*none/);
      expect(staggerBlock).toMatch(/transition:\s*none/);
    });
  });

  // ============================================
  // StrictMode lifecycle
  // ============================================
  describe('StrictMode lifecycle', () => {
    it('completes an onMount animation once under StrictMode', () => {
      const onComplete = vi.fn();
      const { container } = render(
        <StrictMode>
          <AnimatedSection trigger="onMount" duration={300} onAnimationComplete={onComplete}>
            Content
          </AnimatedSection>
        </StrictMode>
      );
      const element = container.firstChild as HTMLElement;

      advance(299);
      expect(onComplete).not.toHaveBeenCalled();

      advance(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(element).toHaveAttribute('data-state', 'visible');
      expect(element).not.toHaveClass(styles.animating ?? '');
    });

    it('completes a manual animate=true animation once under StrictMode', () => {
      const onComplete = vi.fn();
      const { container } = render(
        <StrictMode>
          <AnimatedSection
            trigger="manual"
            animate={true}
            duration={300}
            onAnimationComplete={onComplete}
          >
            Content
          </AnimatedSection>
        </StrictMode>
      );
      const element = container.firstChild as HTMLElement;

      expect(element).toHaveAttribute('data-state', 'animating');
      advance(299);
      expect(onComplete).not.toHaveBeenCalled();

      advance(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(element).toHaveAttribute('data-state', 'visible');
      expect(element).not.toHaveClass(styles.animating ?? '');
    });
  });
});
