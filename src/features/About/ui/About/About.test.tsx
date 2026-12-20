import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AboutContent } from '@/entities/AboutContent';
import { DEVELOPER_DATA } from '@/entities/Developer';
import { About } from './About';

vi.mock('@/shared/lib/i18n/hooks', () => ({
  // About reads `language` to index each LocalizedText pair. There is no
  // i18n fallback branch anymore: without content nothing is invented.
  useLanguage: () => ({ t: (key: string) => key, language: 'ru' }),
}));
vi.mock('@/shared/ui/AnimatedSection', () => ({
  AnimatedSection: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="animated-section">{children}</div>
  ),
}));
vi.mock('@/shared/ui/Image', () => ({
  Image: ({
    'data-testid': dataTestId,
    variant,
    objectFit,
    size,
    className,
    src,
    alt,
  }: {
    'data-testid'?: string;
    variant?: string;
    objectFit?: string;
    size?: string;
    className?: string;
    src?: string;
    alt?: string;
  }) => (
    <div
      data-testid={dataTestId ?? 'mock-image'}
      data-mock="image"
      data-variant={variant}
      data-object-fit={objectFit}
      data-size={size}
      data-src={src}
      data-alt={alt}
      className={className}
    />
  ),
}));

const defaultContent: AboutContent = {
  fullName: DEVELOPER_DATA.fullName,
  descriptions: [
    { en: 'Default pitch one EN', ru: 'DEFAULT_PITCH_ONE' },
    { en: 'Default pitch two EN', ru: 'DEFAULT_PITCH_TWO' },
    { en: 'Default pitch three EN', ru: 'DEFAULT_PITCH_THREE' },
  ],
  stats: {
    aboutStatYears: { en: '5+ years', ru: 'DEFAULT_STAT_YEARS' },
    aboutStatProjects: { en: '20 projects', ru: 'DEFAULT_STAT_PROJECTS' },
    aboutStatUsers: { en: '1M users', ru: 'DEFAULT_STAT_USERS' },
    aboutStatRemote: { en: 'Remote', ru: 'DEFAULT_STAT_REMOTE' },
  },
  ctaLabel: { en: 'Get in touch', ru: 'DEFAULT_CTA' },
  stack: ['react', 'typescript', 'nodejs', 'postgresql', 'docker'],
};

const stackCatalog = [
  { key: 'react', name: 'React' },
  { key: 'typescript', name: 'TypeScript' },
  { key: 'nodejs', name: 'Node.js' },
  { key: 'postgresql', name: 'PostgreSQL' },
  { key: 'docker', name: 'Docker' },
];

const renderDefaultAbout = () =>
  render(<About content={defaultContent} technologies={stackCatalog} />);

describe('About: content-driven composition (E2 §4.6)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the "get in touch" CTA as a Link pointing to #contact', () => {
    renderDefaultAbout();

    const cta = screen.getByRole('link', { name: 'DEFAULT_CTA' });
    expect(cta).toBeInTheDocument();
    expect(cta).toHaveAttribute('href', '#contact');
  });

  it('renders the bottom panel with the decorative accent line', () => {
    renderDefaultAbout();

    expect(screen.getByTestId('about-panel')).toBeInTheDocument();
    const accent = screen.getByTestId('about-accent');
    expect(accent).toBeInTheDocument();
    expect(accent).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders the portrait via the Avatar portrait variant after the panel in the DOM', () => {
    // The inner Image only exists once the contract carries a portrait: with
    // `src=''` Avatar's portrait fallback renders nothing (no bundled webp).
    render(<About content={{ ...defaultContent, portrait: '/images/about/me.png' }} />);

    const panel = screen.getByTestId('about-panel');
    const portrait = screen.getByTestId('about-portrait');
    expect(portrait).toHaveAttribute('data-variant', 'portrait');
    // D14: inside Avatar the inner Image keeps the transparent/contain/full
    // mapping that the vitrina used to spell out by hand.
    const image = screen.getByTestId('mock-image');
    expect(image).toHaveAttribute('data-variant', 'transparent');
    expect(image).toHaveAttribute('data-object-fit', 'contain');
    expect(image).toHaveAttribute('data-size', 'full');
    // Portrait must come AFTER the panel so z-index paints it over the panel.
    expect(panel.compareDocumentPosition(portrait) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('uses the developer full name as the heading instead of the "About" label', () => {
    renderDefaultAbout();

    // level 1: this heading is the page's document outline now (Hero was
    // removed; review fix promoted the silent level-3 to the h1).
    expect(
      screen.getByRole('heading', { level: 1, name: DEVELOPER_DATA.fullName })
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'about' })).not.toBeInTheDocument();
  });

  it('renders the description and CTA from the document instead of i18n keys', () => {
    renderDefaultAbout();

    expect(screen.getByText('DEFAULT_PITCH_ONE')).toBeInTheDocument();
    expect(screen.getByText('DEFAULT_CTA')).toBeInTheDocument();
    expect(screen.queryByText('aboutDescription')).toBeNull();
    expect(screen.queryByText('getInTouch')).toBeNull();
  });

  it('renders the expanded 3-paragraph pitch (recruiter audit P1)', () => {
    renderDefaultAbout();

    expect(screen.getByText('DEFAULT_PITCH_ONE')).toBeInTheDocument();
    expect(screen.getByText('DEFAULT_PITCH_TWO')).toBeInTheDocument();
    expect(screen.getByText('DEFAULT_PITCH_THREE')).toBeInTheDocument();
  });

  it('renders the stack badges from content.stack resolved through the catalog', () => {
    renderDefaultAbout();

    const badges = screen.getByTestId('about-stack');
    for (const tech of ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker']) {
      expect(within(badges).getByText(tech)).toBeInTheDocument();
    }
  });

  it('renders the stats row from the document with decorative separators', () => {
    renderDefaultAbout();

    const stats = screen.getByTestId('about-stats');
    expect(within(stats).getByText('DEFAULT_STAT_YEARS')).toBeInTheDocument();
    expect(within(stats).getByText('DEFAULT_STAT_PROJECTS')).toBeInTheDocument();
    expect(within(stats).getByText('DEFAULT_STAT_USERS')).toBeInTheDocument();
    expect(within(stats).getByText('DEFAULT_STAT_REMOTE')).toBeInTheDocument();
    expect(within(stats).queryByText('aboutStatYears')).toBeNull();
    // Decorative separators are hidden from assistive tech.
    expect(stats.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });

  it('no longer renders the AvatarAbout avatar', () => {
    renderDefaultAbout();

    // AvatarAbout received alt={fullName}; the portrait is decorative (alt="").
    expect(screen.queryAllByAltText(DEVELOPER_DATA.fullName)).toHaveLength(0);
  });
});

describe('About: nullable content (E2 §4.6)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders no seed or i18n fallback when content is omitted', () => {
    render(<About />);

    expect(screen.getByTestId('about-panel')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toBeEmptyDOMElement();
    expect(screen.getByTestId('about-stats')).toBeEmptyDOMElement();
    expect(screen.queryByTestId('about-stack')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText('aboutDescription')).toBeNull();
    expect(screen.queryByText('getInTouch')).toBeNull();
    expect(screen.queryByTestId('mock-image')).toBeNull();
  });

  it('renders no fallback when content is explicitly null', () => {
    render(<About content={null} />);

    expect(screen.getByRole('heading', { level: 1 })).toBeEmptyDOMElement();
    expect(screen.getByTestId('about-stats')).toBeEmptyDOMElement();
    expect(screen.queryByTestId('about-stack')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByTestId('mock-image')).toBeNull();
  });
});

// Store content is passed down by HomePage from the server-backed About
// read model. Content is a hand-built contract literal: features/About may
// import types from entities, never seed/storage from features/AdminAbout.
describe('About: store-content branch (container wiring)', () => {
  const storeContent: AboutContent = {
    fullName: 'STORE_H1_FULL_NAME',
    descriptions: [
      { en: 'store p1 en', ru: 'STORE_PARAGRAPH_ONE_RU' },
      { en: 'store p2 en', ru: 'STORE_PARAGRAPH_TWO_RU' },
      { en: 'store p3 en', ru: 'STORE_PARAGRAPH_THREE_RU' },
    ],
    stats: {
      aboutStatYears: { en: 'store years en', ru: 'STORE_STAT_YEARS_RU' },
      aboutStatProjects: { en: 'store proj en', ru: 'STORE_STAT_PROJECTS_RU' },
      aboutStatUsers: { en: 'store users en', ru: 'STORE_STAT_USERS_RU' },
      aboutStatRemote: { en: 'store remote en', ru: 'STORE_STAT_REMOTE_RU' },
    },
    ctaLabel: { en: 'store cta en', ru: 'STORE_CTA_RU' },
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders every editable value from the content prop instead of i18n keys', () => {
    render(<About content={storeContent} />);

    // h1 — single source with the store (fullName is not localized).
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('STORE_H1_FULL_NAME');

    // Three paragraphs, indexed by language === 'ru'.
    expect(screen.getByText('STORE_PARAGRAPH_ONE_RU')).toBeInTheDocument();
    expect(screen.getByText('STORE_PARAGRAPH_TWO_RU')).toBeInTheDocument();
    expect(screen.getByText('STORE_PARAGRAPH_THREE_RU')).toBeInTheDocument();

    // Four stats.
    const stats = screen.getByTestId('about-stats');
    for (const value of [
      'STORE_STAT_YEARS_RU',
      'STORE_STAT_PROJECTS_RU',
      'STORE_STAT_USERS_RU',
      'STORE_STAT_REMOTE_RU',
    ]) {
      expect(within(stats).getByText(value)).toBeInTheDocument();
    }

    // CTA keeps the #contact contract with the store label.
    const cta = screen.getByRole('link', { name: 'STORE_CTA_RU' });
    expect(cta).toHaveAttribute('href', '#contact');

    // Absent stack is [] — no PROFILE_STACK fallback, no badges.
    expect(screen.queryByTestId('about-stack')).toBeNull();

    // The i18n fallback branch did NOT run (key would be rendered as text).
    expect(screen.queryByText('aboutDescription')).toBeNull();
    expect(screen.queryByText('aboutStatYears')).toBeNull();
    expect(screen.queryByText('getInTouch')).toBeNull();
  });
});

// WU-11: the dynamic vitrina branches of contract (SPEC D13). These pin the
// add/delete shaped content: extra paragraph, removed stat, hidden CTA,
// empty array. Module scope: the portrait/stack suites below reuse the SAME
// fixture.
const baseContent: AboutContent = {
  fullName: 'Dynamic Full Name',
  descriptions: [
    { en: 'p1 en', ru: 'DYNAMIC_P1_RU' },
    { en: 'p2 en', ru: 'DYNAMIC_P2_RU' },
    { en: 'p3 en', ru: 'DYNAMIC_P3_RU' },
  ],
  stats: {
    aboutStatYears: { en: '5+ years', ru: 'DYNAMIC_YEARS_RU' },
  },
  ctaLabel: { en: 'custom cta', ru: 'DYNAMIC_CTA_RU' },
};

describe('About: dynamic content branches (WU-11)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders a 4th paragraph added by the admin', () => {
    const content: AboutContent = {
      ...baseContent,
      descriptions: [...baseContent.descriptions, { en: 'p4 en', ru: 'DYNAMIC_P4_RU' }],
    };

    render(<About content={content} />);

    expect(screen.getByText('DYNAMIC_P4_RU')).toBeInTheDocument();
    expect(screen.getByText('DYNAMIC_P1_RU')).toBeInTheDocument();
  });

  it('hides a stat record the admin deleted', () => {
    render(<About content={baseContent} />);

    const stats = screen.getByTestId('about-stats');
    expect(within(stats).getByText('DYNAMIC_YEARS_RU')).toBeInTheDocument();
    // aboutStatProjects/aboutStatUsers/aboutStatRemote were removed → absent.
    expect(within(stats).queryByText('DYNAMIC_PROJECTS_RU')).toBeNull();
    expect(within(stats).queryByText('aboutStatProjects')).toBeNull();
    expect(within(stats).queryByText('aboutStatUsers')).toBeNull();
    expect(within(stats).queryByText('aboutStatRemote')).toBeNull();
  });

  it('hides the CTA link when ctaLabel is null', () => {
    const content: AboutContent = { ...baseContent, ctaLabel: null };

    render(<About content={content} />);

    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText('getInTouch')).toBeNull();
  });

  it('does not throw on an empty descriptions array', () => {
    const content: AboutContent = { ...baseContent, descriptions: [] };

    expect(() => render(<About content={content} />)).not.toThrow();
    expect(screen.getByTestId('about-panel')).toBeInTheDocument();
    expect(screen.queryByText('DYNAMIC_P1_RU')).toBeNull();
    // The block renders empty — no hardcoded fallback paragraphs leak in.
    expect(screen.queryByText('aboutDescription')).toBeNull();
  });
});

// WU-14 (SPEC D16): the portrait follows the SAME store-prop contract as the
// other fields — `content.portrait` supplies the image, and content WITHOUT a
// portrait renders an empty portrait box (the bundled webp fallback was
// removed by 8a6ebc0a; Avatar renders no Image for an empty src).
describe('About: portrait source (WU-14, D16)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses content.portrait as the image src when it is set', () => {
    const content: AboutContent = { ...baseContent, portrait: '/images/about/me.png' };

    render(<About content={content} />);

    // The inner Image (mocked) carries the src; the Avatar maps it through.
    expect(screen.getByTestId('mock-image')).toHaveAttribute('data-src', '/images/about/me.png');
    expect(screen.getByTestId('about-portrait')).toHaveAttribute('data-variant', 'portrait');
  });

  it('renders no bundled image when content has no portrait', () => {
    render(<About content={baseContent} />);

    // 8a6ebc0a dropped the bundled webp fallback: an empty src makes Avatar's
    // portrait branch render NOTHING (no <Image> at all) instead of a stale
    // static asset. The box itself stays in the DOM.
    expect(screen.getByTestId('about-portrait')).toBeInTheDocument();
    expect(screen.queryByTestId('mock-image')).toBeNull();
  });
});

// WU-3 (contract v3, SPEC E-3): the badges follow `content.stack ?? []` and
// resolve display names from the catalog prop. There is no PROFILE_STACK or
// seed fallback in production.
describe('About: stack badges (WU-3, contract v3)', () => {
  const catalog = [
    { key: 'react', name: 'React' },
    { key: 'nodejs', name: 'Node.js' },
    { key: 'typescript' }, // the catalog shape today: no display name yet
  ];

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the document stack in order, resolved to display names', () => {
    render(
      <About content={{ ...baseContent, stack: ['react', 'nodejs'] }} technologies={catalog} />
    );

    const items = within(screen.getByTestId('about-stack')).getAllByRole('listitem');
    // Document order is preserved (plan WU-5 shares this rule).
    expect(items.map((item) => item.textContent)).toEqual(['React', 'Node.js']);
  });

  it('falls back to the slug key while the catalog carries no display name', () => {
    render(<About content={{ ...baseContent, stack: ['typescript'] }} technologies={catalog} />);

    expect(within(screen.getByTestId('about-stack')).getByText('typescript')).toBeInTheDocument();
  });

  it('renders a key missing from the catalog as-is (honest data, no crash)', () => {
    render(<About content={{ ...baseContent, stack: ['cobol'] }} technologies={catalog} />);

    expect(within(screen.getByTestId('about-stack')).getByText('cobol')).toBeInTheDocument();
  });

  it('renders no badges at all for an intentionally empty stack', () => {
    render(<About content={{ ...baseContent, stack: [] }} technologies={catalog} />);

    expect(screen.queryByTestId('about-stack')).toBeNull();
  });

  it('renders no badges when the document has no stack field (no PROFILE_STACK fallback)', () => {
    render(<About content={baseContent} technologies={catalog} />);

    expect(screen.queryByTestId('about-stack')).toBeNull();
  });

  it('renders raw keys when no catalog prop is passed (bare render)', () => {
    render(<About content={{ ...baseContent, stack: ['react'] }} />);

    expect(within(screen.getByTestId('about-stack')).getByText('react')).toBeInTheDocument();
  });
});
