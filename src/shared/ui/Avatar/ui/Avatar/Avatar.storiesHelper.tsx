/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Meta } from '@storybook/react-vite';
import type { ComponentType } from 'react';
// Self-contained loadable placeholder used by avatar stories. A tiny raster
// PNG data-URI passes sanitizeImageSrc (SVG data-URIs are rejected as an XSS
// vector) so stories are fully self-contained without an image dependency.
export const AVATAR_STORY_SRC =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

// ============================================
// Shared configuration
// ============================================

export const AVATAR_A11Y = {
  config: {
    rules: [
      { id: 'image-alt', enabled: true },
      { id: 'aria-allowed-attr', enabled: true },
    ],
  },
};

// ============================================
// Meta factory
// ============================================

export function createMeta(component: ComponentType<any>, title: string): Meta<any> {
  return {
    title,
    component,
    parameters: { layout: 'centered', a11y: AVATAR_A11Y },
    tags: ['autodocs'],
  };
}

// ============================================
// Story factories
// ============================================

type StoryFactory = Record<string, unknown>;

/** Avatar with fallback initials */
export function storyDefault(args?: Record<string, unknown>): StoryFactory {
  return {
    args: args ?? {},
    parameters: {
      docs: {
        description: { story: 'Avatar with fallback initials.' },
      },
    },
  };
}

/** Avatar with image source */
export function storyWithImage(args?: Record<string, unknown>): StoryFactory {
  return {
    args: { src: AVATAR_STORY_SRC, showSkeleton: false, ...args },
    parameters: {
      docs: {
        description: { story: 'Avatar with image source and effects.' },
      },
    },
  };
}

/** All avatar sizes in a row */
export function storyAllSizes(
  Component: ComponentType<any>,
  sizes: string[],
  extraProps?: Record<string, unknown>
): StoryFactory {
  return {
    render: () => (
      <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
        {sizes.map((size) => (
          <Component key={size} size={size} alt={size.toUpperCase()} {...extraProps} />
        ))}
      </div>
    ),
    parameters: {
      docs: {
        description: { story: `All avatar sizes: ${sizes.join(', ')}.` },
      },
    },
  };
}

/** Avatar in loading state with skeleton */
export function storyLoading(args?: Record<string, unknown>): StoryFactory {
  return {
    args: { showSkeleton: true, forceLoading: true, ...args },
    parameters: {
      docs: {
        description: { story: 'Avatar with skeleton loading state while image is loading.' },
      },
    },
  };
}

/** Avatar without skeleton */
export function storyWithoutSkeleton(args?: Record<string, unknown>): StoryFactory {
  return {
    args: { showSkeleton: false, ...args },
    parameters: {
      docs: {
        description: {
          story: 'Avatar with skeleton disabled. Shows fallback immediately if no src.',
        },
      },
    },
  };
}

/** Avatar with invalid image URL (error state) */
export function storyError(args?: Record<string, unknown>): StoryFactory {
  return {
    args: { src: 'invalid-url.jpg', showSkeleton: false, ...args },
    parameters: {
      docs: {
        description: {
          story: 'Avatar with invalid image URL. Shows fallback after image fails to load.',
        },
      },
    },
  };
}

/** Avatar in light and dark themes */
export function storyThemeVariants(
  Component: ComponentType<any>,
  props?: Record<string, unknown>
): StoryFactory {
  return {
    render: () => (
      <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
        <div
          data-theme="light"
          style={{
            padding: '16px',
            background: 'var(--color-surface)',
            borderRadius: '8px',
          }}
        >
          <p
            style={{
              marginBottom: '8px',
              fontSize: '14px',
              color: 'var(--color-text-secondary)',
            }}
          >
            Light Theme
          </p>
          <Component alt="Konstantine" {...props} />
        </div>
        <div
          data-theme="dark"
          style={{
            padding: '16px',
            background: 'var(--color-surface)',
            borderRadius: '8px',
          }}
        >
          <p
            style={{
              marginBottom: '8px',
              fontSize: '14px',
              color: 'var(--color-text-secondary)',
            }}
          >
            Dark Theme
          </p>
          <Component alt="Konstantine" {...props} />
        </div>
      </div>
    ),
    parameters: {
      docs: {
        description: {
          story: 'Avatar in light and dark themes. Effects adapt using CSS variables.',
        },
      },
    },
  };
}

/** Avatar states: loading, error, loaded */
export function storyGradientStates(
  Component: ComponentType<any>,
  extraProps?: Record<string, unknown>
): StoryFactory {
  return {
    render: () => (
      <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
        <Component alt="Loading" forceLoading={true} showSkeleton={true} {...extraProps} />
        <Component alt="Error" src="invalid.jpg" showSkeleton={false} {...extraProps} />
        <Component alt="Loaded" src={AVATAR_STORY_SRC} showSkeleton={false} {...extraProps} />
      </div>
    ),
    parameters: {
      docs: {
        description: {
          story: 'Avatar in all states: loading (skeleton), error (fallback), loaded (image).',
        },
      },
    },
  };
}

/** Responsive sizes with labels */
// ============================================
// Component-specific factories
// ============================================

/** AvatarHero: effects comparison grid */
export function storyHeroEffectsComparison(
  Component: ComponentType<any>,
  src?: string
): StoryFactory {
  const renderCell = (alt: string, glow: boolean, ring: boolean, label: string) => (
    <div style={{ textAlign: 'center' }}>
      <Component alt={alt} size="lg" showGlow={glow} showRing={ring} {...(src ? { src } : {})} />
      <p style={{ marginTop: '8px', fontSize: '14px', color: 'var(--color-text-secondary)' }}>
        {label}
      </p>
    </div>
  );

  return {
    render: () => (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '24px' }}>
        {renderCell('No Effects', false, false, 'No Effects')}
        {renderCell('Glow Only', true, false, 'Glow Only')}
        {renderCell('Ring Only', false, true, 'Ring Only')}
        {renderCell('Both Effects', true, true, 'Both Effects')}
      </div>
    ),
    parameters: {
      docs: {
        description: {
          story: 'Effects comparison: no effects, glow only, ring only, both effects.',
        },
      },
    },
  };
}

/** AvatarAbout: single initial */
export function storyAboutSingleInitial(args?: Record<string, unknown>): StoryFactory {
  return {
    args: { maxInitials: 1, ...args },
    parameters: {
      docs: {
        description: { story: 'AvatarAbout with single initial (maxInitials=1).' },
      },
    },
  };
}
