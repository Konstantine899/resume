import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { HTMLAttributes } from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Avatar } from './Avatar';
import { AvatarFallback } from '../AvatarFallback/AvatarFallback';
import fallbackStyles from '../AvatarFallback/AvatarFallback.module.scss';

describe('Avatar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Rendering', () => {
    it('должен рендериться с alt текстом', () => {
      render(<Avatar alt="Test User" />);

      const avatar = screen.getByRole('img');
      expect(avatar).toHaveAttribute('aria-label', 'Test User');
    });

    it('должен рендериться с изображением при наличии src', () => {
      const { container } = render(
        <Avatar src="https://example.com/avatar.jpg" alt="Test User" showSkeleton={false} />
      );

      const image = container.querySelector('img[src="https://example.com/avatar.jpg"]');
      expect(image).toBeInTheDocument();
    });

    it('должен рендериться с fallback при отсутствии src', () => {
      render(<Avatar alt="John Doe" showSkeleton={false} />);

      expect(screen.getByText('JD')).toBeInTheDocument();
    });

    it('должен рендериться с кастомным fallback', () => {
      const CustomFallback = <div data-testid="custom-fallback">Custom</div>;

      render(<Avatar alt="Test" fallback={CustomFallback} showSkeleton={false} />);

      expect(screen.getByTestId('custom-fallback')).toBeInTheDocument();
    });

    it('должен применять кастомный className', () => {
      const { container } = render(<Avatar alt="Test" className="custom-class" />);

      expect(container.firstChild).toHaveClass('custom-class');
    });

    it('должен рендериться с variant="circle"', () => {
      const { container } = render(<Avatar alt="Test" variant="circle" />);

      expect(container.firstChild).toHaveClass(/circle/);
    });

    it('должен рендериться с variant="square"', () => {
      const { container } = render(<Avatar alt="Test" variant="square" />);

      expect(container.firstChild).toHaveClass(/square/);
    });
  });

  describe('Sizes', () => {
    const sizes: Array<'sm' | 'md' | 'lg' | 'xl'> = ['sm', 'md', 'lg', 'xl'];

    sizes.forEach((size) => {
      it(`должен рендериться с размером ${size}`, () => {
        const { container } = render(<Avatar alt="Test" size={size} showSkeleton={false} />);

        expect((container.firstChild as HTMLElement).className).toContain(size);
      });
    });

    it('uses the compact scale and fills the root instead of oversized inline Image dimensions', () => {
      const { container } = render(
        <Avatar src="/avatar.png" alt="Test" size="md" showSkeleton={false} />
      );
      const root = container.firstChild as HTMLElement;
      const figure = container.querySelector('figure') as HTMLElement;

      expect(root).toHaveAttribute('data-size', 'md');
      expect(figure.style.width).toBe('100%');
      expect(figure.style.height).toBe('100%');
    });
  });

  describe('Image Loading', () => {
    it('должен показывать скелетон во время загрузки', () => {
      const { container } = render(
        <Avatar src="https://example.com/avatar.jpg" alt="Test" showSkeleton={true} forceLoading />
      );

      // Skeleton внутри Image имеет role="status", но скрыт через aria-hidden
      expect(container.querySelector('[role="status"]')).toBeInTheDocument();
    });

    it('не должен показывать скелетон при showSkeleton=false', () => {
      const { container } = render(
        <Avatar src="https://example.com/avatar.jpg" alt="Test" showSkeleton={false} />
      );

      expect(container.querySelector('[role="status"]')).not.toBeInTheDocument();
    });

    it('должен показывать fallback при ошибке загрузки', () => {
      const { container } = render(
        <Avatar src="https://invalid-url.com/avatar.jpg" alt="Test User" showSkeleton={false} />
      );
      const img = container.querySelector('img') as HTMLImageElement;
      fireEvent.error(img);

      expect(container.firstChild).toHaveAttribute('data-state', 'error');
      expect(screen.getByText('TU')).toBeInTheDocument();
    });

    it('updates to loaded state when the image loads', () => {
      const { container } = render(
        <Avatar src="https://example.com/avatar.jpg" alt="Test" showSkeleton={false} />
      );
      const img = container.querySelector('img') as HTMLImageElement;
      fireEvent.load(img);

      expect(container.firstChild).toHaveAttribute('data-state', 'loaded');
    });
  });

  describe('Accessibility', () => {
    it('должен иметь role="img"', () => {
      const { container } = render(<Avatar alt="Test User" />);

      expect(container.querySelector('[role="img"]')).toBeInTheDocument();
    });

    it('должен иметь aria-label с alt текстом', () => {
      const { container } = render(<Avatar alt="Test User" />);

      expect(container.querySelector('[aria-label="Test User"]')).toBeInTheDocument();
    });

    it('должен иметь data-state="loading" атрибут', () => {
      const { container } = render(<Avatar alt="Test" />);

      expect(container.firstChild).toHaveAttribute('data-state', 'loading');
    });

    it('должен иметь data-state="loading" при forceLoading', () => {
      const { container } = render(<Avatar alt="Test" forceLoading />);

      const avatar = container.firstChild as HTMLElement;
      expect(avatar).toHaveAttribute('data-state', 'loading');
    });

    it('renders a decorative root without role or aria-label when alt is empty', () => {
      const { container } = render(<Avatar alt="" showSkeleton={false} />);
      const avatar = container.firstChild as HTMLElement;

      expect(avatar).not.toHaveAttribute('role');
      expect(avatar).not.toHaveAttribute('aria-label');
    });

    it('keeps internal accessibility and state attrs ahead of rest props', () => {
      const injectedProps = {
        'data-state': 'error',
        'data-size': 'sm',
      } as unknown as HTMLAttributes<HTMLElement>;

      render(
        <Avatar
          alt="Test User"
          role="presentation"
          aria-label="Injected"
          title="forwarded"
          {...injectedProps}
        />
      );

      const avatar = screen.getByRole('img');
      expect(avatar).toHaveAttribute('aria-label', 'Test User');
      expect(avatar).toHaveAttribute('title', 'forwarded');
      expect(avatar).toHaveAttribute('data-state', 'loading');
      expect(avatar).toHaveAttribute('data-size', 'md');
    });
  });

  describe('Children', () => {
    it('должен рендерить children', () => {
      render(
        <Avatar alt="Test">
          <div data-testid="child">Child Content</div>
        </Avatar>
      );

      expect(screen.getByTestId('child')).toBeInTheDocument();
    });

    it('должен рендерить переданные children', () => {
      render(
        <Avatar alt="Test">
          <div className="badge">Badge</div>
        </Avatar>
      );

      expect(screen.getByText('Badge')).toBeInTheDocument();
    });
  });

  describe('Empty src handling', () => {
    it('должен показывать fallback при пустой src', async () => {
      render(<Avatar src="" alt="Test User" />);

      await waitFor(() => {
        expect(screen.getByText('TU')).toBeInTheDocument();
      });
    });

    it('должен показывать fallback при src=undefined', async () => {
      render(<Avatar src={undefined} alt="Test User" />);

      await waitFor(() => {
        expect(screen.getByText('TU')).toBeInTheDocument();
      });
    });
  });

  describe('forceLoading', () => {
    it('должен показывать скелетон при forceLoading=true', () => {
      render(
        <Avatar
          src="https://example.com/avatar.jpg"
          alt="Test"
          forceLoading={true}
          showSkeleton={true}
        />
      );

      expect(screen.getByRole('img')).toBeInTheDocument();
    });

    it('не должен переключаться в loaded состояние при forceLoading=true', () => {
      const { container } = render(
        <Avatar src="https://example.com/avatar.jpg" alt="Test" forceLoading={true} />
      );

      expect(container.firstChild).toHaveAttribute('data-state', 'loading');
    });
  });

  describe('Callbacks', () => {
    it('calls onError with the error event when image fails to load', () => {
      const onError = vi.fn();
      const { container } = render(
        <Avatar src="invalid.jpg" onError={onError} showSkeleton={false} />
      );
      const img = container.querySelector('img') as HTMLImageElement;
      fireEvent.error(img);
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0]?.[0]).toBeTruthy();
    });

    it('calls onLoad with the load event when image loads successfully', () => {
      const onLoad = vi.fn();
      const { container } = render(<Avatar src="valid.jpg" onLoad={onLoad} showSkeleton={false} />);
      const img = container.querySelector('img') as HTMLImageElement;
      fireEvent.load(img);
      expect(onLoad).toHaveBeenCalledTimes(1);
      expect(onLoad.mock.calls[0]?.[0]).toBeTruthy();
    });
  });
});

describe('AvatarFallback', () => {
  it('должен рендерить инициалы из имени', () => {
    render(<AvatarFallback name="John Doe" />);

    expect(screen.getByText('JD')).toBeInTheDocument();
  });

  it('должен рендерить первую букву если имя односложное', () => {
    render(<AvatarFallback name="John" />);

    expect(screen.getByText('J')).toBeInTheDocument();
  });

  it('должен применять класс fallback', () => {
    const { container } = render(<AvatarFallback name="Test" size="sm" />);

    expect(container.firstChild).toHaveClass(fallbackStyles.fallback ?? '');
  });

  it('должен применять кастомный className', () => {
    const { container } = render(<AvatarFallback name="Test" className="custom-class" />);

    expect(container.firstChild).toHaveClass('custom-class');
  });

  it('должен рендериться без name', () => {
    const { container } = render(<AvatarFallback />);

    expect(container.firstChild).toBeInTheDocument();
  });
});

describe('Avatar polymorphic', () => {
  it('должен рендериться как div по умолчанию', () => {
    const { container } = render(<Avatar alt="Default" />);
    expect((container.firstChild as HTMLElement).tagName).toBe('DIV');
  });

  it('должен рендериться как article при component="article"', () => {
    const { container } = render(<Avatar component="article" alt="Article" />);
    expect(container.querySelector('article')).toBeInTheDocument();
  });

  it('должен рендериться как section при component="section"', () => {
    const { container } = render(<Avatar component="section" alt="Section" />);
    expect(container.querySelector('section')).toBeInTheDocument();
  });

  it('должен рендериться как link при component="a" с href', () => {
    render(<Avatar component="a" href="/profile" alt="Link" />);
    const link = screen.getByRole('img');
    expect(link.closest('a')).toHaveAttribute('href', '/profile');
  });

  it('должен сохранять data-attributes при polymorphic rendering', () => {
    const { container } = render(
      <Avatar component="article" alt="Test" size="lg" variant="circle" />
    );
    const article = container.querySelector('article');
    expect(article).toHaveAttribute('data-size', 'lg');
    expect(article).toHaveAttribute('data-variant', 'circle');
  });

  it('должен применять кастомный className при polymorphic rendering', () => {
    const { container } = render(
      <Avatar component="section" alt="Test" className="custom-class" />
    );
    const section = container.querySelector('section');
    expect(section).toHaveClass('custom-class');
  });
});

describe('Avatar portrait variant (WU-13)', () => {
  it('marks the root with data-variant="portrait" and skips the fixed size class', () => {
    const { container } = render(
      <Avatar
        variant="portrait"
        src="https://example.com/portrait.png"
        alt=""
        showSkeleton={false}
      />
    );

    const root = container.firstChild as HTMLElement;
    expect(root).toHaveAttribute('data-variant', 'portrait');
    expect(root.className).toContain('portrait');
    // Fill-container contract: the consumer's layout class owns the box — the
    // fixed size mixin (sm/md/lg/xl) must not fight it at equal specificity.
    expect(root.className).not.toContain('md');
  });

  it('maps the inner Image to transparent/contain/full with no fixed inline size', () => {
    const { container } = render(
      <Avatar variant="portrait" src="/portrait.png" alt="" showSkeleton={false} />
    );

    const figure = container.querySelector('figure');
    expect(figure).toHaveAttribute('data-variant', 'transparent');
    expect(figure?.className ?? '').toContain('objectFitContain');
    expect(figure?.className ?? '').toContain('sizeFull');
    // No inline width/height — size="full" keeps the image a fill-container.
    expect((figure as HTMLElement).style.width).toBeFalsy();
    expect((figure as HTMLElement).style.height).toBeFalsy();
  });

  it('does not draw the initials fallback circle for portrait', () => {
    const { container } = render(<Avatar variant="portrait" alt="John Doe" />);

    // No src → the initials circle would paint over the transparent portrait
    // box — portrait renders an empty container instead.
    expect(screen.queryByText('JD')).toBeNull();
    expect(container.querySelector('[class*="fallback"]')).toBeNull();
  });

  it('still honors a custom fallback node', () => {
    render(
      <Avatar
        variant="portrait"
        alt="Portrait"
        fallback={<span data-testid="portrait-fallback">P</span>}
      />
    );

    expect(screen.getByTestId('portrait-fallback')).toBeInTheDocument();
  });

  it('renders a decorative root without role="img" when alt is empty', () => {
    // axe 4.13 `role-img-alt`: role="img" with an empty label is a violation.
    // An empty alt is the decorative contract (About vitrina) — the root must
    // expose nothing, exactly like the plain decorative Image it replaced.
    const { container } = render(
      <Avatar variant="portrait" src="/portrait.png" alt="" showSkeleton={false} />
    );

    const root = container.firstChild as HTMLElement;
    expect(root).not.toHaveAttribute('role');
    expect(root).not.toHaveAttribute('aria-label');
  });
});
