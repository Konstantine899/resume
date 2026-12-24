// resolveTechIcons tests (E2 §4.1: production callers pass the catalog from
// the store; the seed default exists only for bare tests/Storybook).
// Unknown keys are skipped + warned; invalid URLs are skipped too.
//
// NOTE: this file deliberately does NOT import entities/Project — the
// "every seed PROJECTS techIcons key resolves" guard cannot live inside this
// entity (entities→entities is banned) and moves to features/MyWork (WU-2).

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Technology } from '../model/types/types';
import { resolveTechIcons } from './utils';

// Independent literals — byte-parity with the old TECH_ICONS entries.
const REACT_ICON = {
  name: 'React',
  url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/react/react-original.svg',
  invertInDark: true,
};
const NEXTJS_ICON = {
  name: 'Next.js',
  url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/nextjs/nextjs-original.svg',
  invertInDark: true,
};
const CSS_ICON = {
  name: 'CSS3',
  url: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/css3/css3-original.svg',
};

const CATALOG: readonly Technology[] = [
  { key: 'react', name: 'React', url: REACT_ICON.url, invertInDark: true },
  { key: 'nextjs', name: 'Next.js', url: NEXTJS_ICON.url, invertInDark: true },
  { key: 'css', name: 'CSS3', url: CSS_ICON.url },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('resolveTechIcons', () => {
  it('resolves known keys to TechIcon objects in the given order', () => {
    expect(resolveTechIcons(['react', 'nextjs'], CATALOG)).toEqual([REACT_ICON, NEXTJS_ICON]);
  });

  it('falls back to the seed catalog when no catalog is passed (bare tests/Storybook)', () => {
    expect(resolveTechIcons(['react', 'nextjs'])).toEqual([REACT_ICON, NEXTJS_ICON]);
  });

  it('does not leak the key field into TechIcon output', () => {
    for (const icon of resolveTechIcons(['react'], CATALOG)) {
      expect(icon).not.toHaveProperty('key');
    }
  });

  it('falls back to the catalog key when a server-adapted entry has no name', () => {
    const adapted: readonly Technology[] = [
      { key: 'react', url: REACT_ICON.url, invertInDark: true },
    ];

    const [icon] = resolveTechIcons(['react'], adapted);

    expect(icon).toEqual({
      name: 'react',
      url: REACT_ICON.url,
      invertInDark: true,
    });
    expect(icon).not.toHaveProperty('key');
  });

  it('preserves an explicit local display name when present', () => {
    const localCatalog: readonly Technology[] = [
      { key: 'react', name: 'React Local', url: REACT_ICON.url, invertInDark: false },
    ];

    const [icon] = resolveTechIcons(['react'], localCatalog);

    expect(icon).toEqual({
      name: 'React Local',
      url: REACT_ICON.url,
      invertInDark: false,
    });
    expect(icon).not.toHaveProperty('key');
  });

  it('skips unknown keys with a console.warn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(resolveTechIcons(['react', 'definitely-not-a-key', 'css'], CATALOG)).toEqual([
      REACT_ICON,
      CSS_ICON,
    ]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('definitely-not-a-key'));
  });

  it('uses the provided catalog (removed key is skipped with a warn)', () => {
    const withoutReact = CATALOG.filter((tech) => tech.key !== 'react');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(resolveTechIcons(['react', 'css'], withoutReact)).toEqual([CSS_ICON]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('react'));
  });

  it('skips entries whose url fails isTechnologyUrl (unsafe URL never reaches <img>)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const unsafe: readonly Technology[] = [
      { key: 'bad', name: 'Bad', url: 'javascript' + ':alert(1)' },
      { key: 'legacy', name: 'Legacy', url: '/images/legacy.svg' },
      { key: 'media', name: 'Media', url: '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp' },
    ];

    expect(resolveTechIcons(['bad', 'legacy', 'media'], unsafe)).toEqual([
      { name: 'Media', url: '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.webp' },
    ]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('returns an empty array for empty input without warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(resolveTechIcons([], CATALOG)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });
});
