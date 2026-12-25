import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AvatarHero } from './AvatarHero';

describe('AvatarHero', () => {
  it('renders with default size xl', () => {
    const { container } = render(<AvatarHero alt="Test" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('xl');
    expect(avatar).toHaveAttribute('data-size', 'xl');
  });

  it('renders with small size', () => {
    const { container } = render(<AvatarHero alt="Test" size="sm" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('sm');
  });

  it('renders with medium size', () => {
    const { container } = render(<AvatarHero alt="Test" size="md" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('md');
  });

  it('renders with large size', () => {
    const { container } = render(<AvatarHero alt="Test" size="lg" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('lg');
  });

  it('uses the hero scale (100/200/300) for the inner Image', () => {
    const { container } = render(
      <AvatarHero alt="Test" size="sm" src="/test.png" showSkeleton={false} />
    );

    const figure = container.querySelector('figure') as HTMLElement;
    expect(figure.style.width).toBe('100px');
    expect(figure.style.height).toBe('100px');
  });

  it('renders with custom className', () => {
    const { container } = render(
      <AvatarHero alt="Test" className="custom-avatar" showSkeleton={false} />
    );
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('custom-avatar');
  });

  it('renders glow effect when showGlow is true', () => {
    const { container } = render(<AvatarHero alt="Test" showGlow showSkeleton={false} />);
    const glow = container.querySelector('[data-avatar-effect="glow"]');
    expect(glow).toBeInTheDocument();
  });

  it('renders ring effect when showRing is true', () => {
    const { container } = render(<AvatarHero alt="Test" showRing showSkeleton={false} />);
    const ring = container.querySelector('[data-avatar-effect="ring"]');
    expect(ring).toBeInTheDocument();
  });

  it('renders both glow and ring effects', () => {
    const { container } = render(<AvatarHero alt="Test" showGlow showRing showSkeleton={false} />);
    const glow = container.querySelector('[data-avatar-effect="glow"]');
    const ring = container.querySelector('[data-avatar-effect="ring"]');
    expect(glow).toBeInTheDocument();
    expect(ring).toBeInTheDocument();
  });

  it('renders skeleton when forceLoading', () => {
    const { container } = render(<AvatarHero alt="Test" src="/test.jpg" forceLoading />);
    expect(container.querySelector('[role="status"]')).toBeInTheDocument();
  });

  it('hides skeleton when showSkeleton is false', () => {
    const { container } = render(
      <AvatarHero alt="Test" src="/test.jpg" forceLoading showSkeleton={false} />
    );
    expect(container.querySelector('[role="status"]')).not.toBeInTheDocument();
  });

  it('renders children', () => {
    render(
      <AvatarHero alt="Test" showSkeleton={false}>
        <span data-testid="child">Child</span>
      </AvatarHero>
    );
    expect(screen.getByTestId('child')).toBeInTheDocument();
  });

  it('has data-state="loading" attribute when loading', () => {
    const { container } = render(<AvatarHero alt="Test" forceLoading />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).toHaveAttribute('data-state', 'loading');
  });

  it('shows the initials fallback and error state on image error', () => {
    const { container } = render(
      <AvatarHero alt="Test User" src="test-image.jpg" showSkeleton={false} />
    );
    const img = container.querySelector('img') as HTMLImageElement;
    fireEvent.error(img);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).toHaveAttribute('data-state', 'error');
    expect(screen.getByText('TU')).toBeInTheDocument();
  });

  it('updates to loaded state on image load', () => {
    const { container } = render(
      <AvatarHero alt="Test" src="test-image.jpg" showSkeleton={false} />
    );
    const img = container.querySelector('img') as HTMLImageElement;
    fireEvent.load(img);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).toHaveAttribute('data-state', 'loaded');
  });

  it('forwards srcSet and priority to Image', () => {
    const { container } = render(
      <AvatarHero
        alt="Test"
        src="/image.png"
        srcSet="/small.png 1x, /large.png 2x"
        priority
        showSkeleton={false}
      />
    );

    const img = container.querySelector('img') as HTMLImageElement;
    expect(img.getAttribute('srcset')).toBe('/small.png 1x, /large.png 2x');
    expect(img).toHaveAttribute('loading', 'eager');
    expect(img).toHaveAttribute('fetchpriority', 'high');
  });

  it('suppresses role="img" and aria-label for empty alt', () => {
    const { container } = render(<AvatarHero alt="" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).not.toHaveAttribute('role');
    expect(avatar).not.toHaveAttribute('aria-label');
  });

  it('shows skeleton on initial load', () => {
    const { container } = render(<AvatarHero alt="Test" src="/test.jpg" />);
    expect(container.querySelector('[role="status"]')).toBeInTheDocument();
  });

  it('shows initial loading state', () => {
    render(<AvatarHero alt="Test" src="/test.jpg" />);
    const avatar = document.querySelector('[role="img"]') as HTMLElement;
    expect(avatar).toHaveAttribute('data-state', 'loading');
  });
});
