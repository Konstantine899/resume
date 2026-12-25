import { describe, it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { AvatarAbout } from './AvatarAbout';

describe('AvatarAbout', () => {
  it('renders with default size lg', () => {
    const { container } = render(<AvatarAbout alt="Test" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('lg');
    expect(avatar).toHaveAttribute('data-size', 'lg');
  });

  it('renders with small size', () => {
    const { container } = render(<AvatarAbout alt="Test" size="sm" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('sm');
  });

  it('renders with medium size', () => {
    const { container } = render(<AvatarAbout alt="Test" size="md" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('md');
  });

  it('uses the hero scale (100/200/300) for the inner Image', () => {
    const { container } = render(
      <AvatarAbout alt="Test" size="md" src="/test.png" showSkeleton={false} />
    );

    const figure = container.querySelector('figure') as HTMLElement;
    expect(figure.style.width).toBe('200px');
    expect(figure.style.height).toBe('200px');
  });

  it('renders with custom className', () => {
    const { container } = render(
      <AvatarAbout alt="Test" className="custom-avatar" showSkeleton={false} />
    );
    const avatar = container.firstChild as HTMLElement;
    expect(avatar.className).toContain('custom-avatar');
  });

  it('renders skeleton when forceLoading', () => {
    const { container } = render(<AvatarAbout alt="Test" forceLoading />);
    expect(container.querySelector('[role="status"]')).toBeInTheDocument();
  });

  it('hides skeleton when showSkeleton is false', () => {
    const { container } = render(<AvatarAbout alt="Test" forceLoading showSkeleton={false} />);
    expect(container.querySelector('[role="status"]')).not.toBeInTheDocument();
  });

  it('has data-state="loading" attribute when loading', () => {
    const { container } = render(<AvatarAbout alt="Test" forceLoading />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).toHaveAttribute('data-state', 'loading');
  });

  it('shows the initials fallback and error state on image error', () => {
    const { container } = render(
      <AvatarAbout alt="Test User" src="test-image.jpg" showSkeleton={false} />
    );
    const img = container.querySelector('img') as HTMLImageElement;
    fireEvent.error(img);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).toHaveAttribute('data-state', 'error');
    expect(screen.getByText('TU')).toBeInTheDocument();
  });

  it('updates to loaded state on image load', () => {
    const { container } = render(
      <AvatarAbout alt="Test" src="test-image.jpg" showSkeleton={false} />
    );
    const img = container.querySelector('img') as HTMLImageElement;
    fireEvent.load(img);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).toHaveAttribute('data-state', 'loaded');
  });

  it('renders children', () => {
    render(
      <AvatarAbout alt="Test" showSkeleton={false}>
        <span data-testid="about-child">Child</span>
      </AvatarAbout>
    );
    expect(screen.getByTestId('about-child')).toBeInTheDocument();
  });

  it('forwards srcSet and priority to Image', () => {
    const { container } = render(
      <AvatarAbout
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

  it('forwards maxInitials to AvatarFallback', () => {
    render(<AvatarAbout alt="John Doe Smith" maxInitials={3} showSkeleton={false} />);
    expect(screen.getByText('JDS')).toBeInTheDocument();
  });

  it('suppresses role="img" and aria-label for empty alt', () => {
    const { container } = render(<AvatarAbout alt="" showSkeleton={false} />);
    const avatar = container.firstChild as HTMLElement;
    expect(avatar).not.toHaveAttribute('role');
    expect(avatar).not.toHaveAttribute('aria-label');
  });
});
