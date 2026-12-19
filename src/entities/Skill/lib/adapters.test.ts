import { describe, expect, it, vi } from 'vitest';
import { MEDIA_BASE } from '@/shared/lib/media';
import type { PublicSkillCategoryDto } from '@/shared/api';

import {
  DEFAULT_SKILL_ICON,
  adaptSkillCategories,
  adaptSkillTechnology,
  findUnwritableSkillIcon,
  isSafeIconFilter,
  normalizeSkillIconSvg,
  toSkillCategoryUpsertDto,
  toSkillIconWriteValue,
  toSkillTechnologyDto,
  type LegacySkillTechnologyInput,
} from './adapters';
import type { SkillTechnology } from '../model/types/types';

const UUID_KEY = '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.svg';
const INLINE_SVG = '<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>';
const INLINE_SVG_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(INLINE_SVG)}`;
const INLINE_SVG_BASE64_DATA_URI = `data:image/svg+xml;base64,${btoa(INLINE_SVG)}`;

describe('Skill adapters — read mapping', () => {
  it('maps a category list, normalizing inline SVG to a data URI', () => {
    const categories = adaptSkillCategories([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'React', iconSvg: 'https://cdn.example/react.svg', invertInDark: true },
          {
            name: 'Legacy',
            iconSvg: INLINE_SVG,
            iconFilter: 'invert(1)',
          },
        ],
      },
    ]);

    expect(categories).toEqual([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'React', iconSvg: 'https://cdn.example/react.svg', invertInDark: true },
          {
            name: 'Legacy',
            iconSvg: INLINE_SVG_DATA_URI,
            iconFilter: 'invert(1)',
          },
        ],
      },
    ]);
  });

  it('skips unknown categories with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = adaptSkillCategories([
      { category: 'mobile', categoryName: 'Mobile', technologies: [] },
      { category: 'backend', categoryName: 'Backend', technologies: [] },
    ]);

    expect(result.map((category) => category.category)).toEqual(['backend']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('mobile'));
    warn.mockRestore();
  });

  it('normalizes icon sources: inline svg, media key, http(s), data, default', () => {
    expect(normalizeSkillIconSvg(INLINE_SVG)).toBe(INLINE_SVG_DATA_URI);
    expect(normalizeSkillIconSvg(UUID_KEY)).toBe(`${MEDIA_BASE}/${UUID_KEY}`);
    expect(normalizeSkillIconSvg('https://cdn.example/icon.svg')).toBe(
      'https://cdn.example/icon.svg'
    );
    expect(normalizeSkillIconSvg('data:image/svg+xml;base64,AAAA')).toBe(
      'data:image/svg+xml;base64,AAAA'
    );
    expect(normalizeSkillIconSvg('/media/icon.svg')).toBe('/media/icon.svg');
    expect(normalizeSkillIconSvg('')).toBe(DEFAULT_SKILL_ICON);
    expect(normalizeSkillIconSvg('   ')).toBe(DEFAULT_SKILL_ICON);
    expect(normalizeSkillIconSvg(undefined)).toBe(DEFAULT_SKILL_ICON);
  });

  it('maps legacy techKey→name and invertInDarkOverride→invertInDark on read', () => {
    const adapted = adaptSkillTechnology({
      name: '',
      iconSvg: 'react',
      techKey: 'react',
      invertInDarkOverride: true,
    } as LegacySkillTechnologyInput);
    expect(adapted).toEqual({ name: 'react', iconSvg: 'react', invertInDark: true });

    const fromKey = adaptSkillTechnology({
      iconSvg: 'react',
      techKey: 'react',
    } as unknown as LegacySkillTechnologyInput);
    expect(fromKey?.name).toBe('react');
  });

  it('trims names and skips empty or >48 char technologies with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const categories = adaptSkillCategories([
      {
        category: 'frontend',
        categoryName: '  Frontend  ',
        technologies: [
          { name: '  React  ', iconSvg: 'https://cdn.example/react.svg' },
          { name: '   ', iconSvg: 'https://cdn.example/blank.svg' },
          { name: 'a'.repeat(49), iconSvg: 'https://cdn.example/long.svg' },
          {
            name: '',
            iconSvg: 'https://cdn.example/legacy.svg',
            techKey: '  Preact  ',
          } as unknown as PublicSkillCategoryDto['technologies'][number],
        ],
      },
    ]);

    expect(categories).toHaveLength(1);
    expect(categories[0]?.categoryName).toBe('Frontend');
    expect(categories[0]?.technologies).toEqual([
      { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
      { name: 'Preact', iconSvg: 'https://cdn.example/legacy.svg' },
    ]);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('skipped'));
    warn.mockRestore();
  });

  it('falls back to the category string when categoryName is blank', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const categories = adaptSkillCategories([
      { category: 'backend', categoryName: '   ', technologies: [] },
    ]);
    expect(categories).toEqual([
      { category: 'backend', categoryName: 'backend', technologies: [] },
    ]);
    warn.mockRestore();
  });

  it('passes through only safe iconFilter grammar', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const safe = adaptSkillTechnology({
      name: 'Safe',
      iconSvg: 'https://cdn.example/safe.svg',
      iconFilter:
        'brightness(0) saturate(100%) invert(87%) sepia(99%) saturate(339%) hue-rotate(346deg)',
    });
    expect(safe?.iconFilter).toContain('hue-rotate(346deg)');

    const dropShadow = adaptSkillTechnology({
      name: 'Shadow',
      iconSvg: 'https://cdn.example/shadow.svg',
      iconFilter: 'drop-shadow(0 0 2px rgba(0, 0, 0, 0.5))',
    });
    expect(dropShadow?.iconFilter).toBe('drop-shadow(0 0 2px rgba(0, 0, 0, 0.5))');

    const unsafe = adaptSkillTechnology({
      name: 'Unsafe',
      iconSvg: 'https://cdn.example/unsafe.svg',
      iconFilter: 'invert(1); background: url(javascript:alert(1))',
    });
    expect(unsafe).toEqual({ name: 'Unsafe', iconSvg: 'https://cdn.example/unsafe.svg' });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Unsafe iconFilter'));
    warn.mockRestore();

    expect(isSafeIconFilter('invert(1)')).toBe(true);
    expect(isSafeIconFilter('url(https://evil.example/x.svg)')).toBe(false);
    expect(isSafeIconFilter('invert(1) "unterminated')).toBe(false);
  });

  it('finds the first technology with an unwritable icon for pre-write checks', () => {
    expect(
      findUnwritableSkillIcon({
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'React', iconSvg: 'https://cdn.example/react.svg' },
          { name: 'Legacy', iconSvg: '/assets/legacy-Ab12cd34.svg' },
        ],
      })
    ).toEqual({ name: 'Legacy', iconSvg: '/assets/legacy-Ab12cd34.svg' });
    expect(
      findUnwritableSkillIcon({
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
      })
    ).toBeNull();
  });

  it('prefers the explicit name and invertInDark over legacy fields', () => {
    const adapted = adaptSkillTechnology({
      name: 'Preact',
      iconSvg: 'https://cdn.example/preact.svg',
      techKey: 'react',
      invertInDark: false,
      invertInDarkOverride: true,
    } as LegacySkillTechnologyInput);
    expect(adapted).toEqual({
      name: 'Preact',
      iconSvg: 'https://cdn.example/preact.svg',
      invertInDark: false,
    });
  });

  it('accepts a normal public category DTO', () => {
    const dto: PublicSkillCategoryDto = {
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
    };
    expect(adaptSkillCategories([dto])).toHaveLength(1);
  });
});

describe('Skill adapters — write conversion', () => {
  it('inverts icon SVG forms to the wire value (utf8 and base64)', () => {
    expect(toSkillIconWriteValue(INLINE_SVG)).toBe(INLINE_SVG);
    expect(toSkillIconWriteValue(INLINE_SVG_DATA_URI)).toBe(INLINE_SVG);
    expect(toSkillIconWriteValue(INLINE_SVG_BASE64_DATA_URI)).toBe(INLINE_SVG);
    expect(toSkillIconWriteValue(`${MEDIA_BASE}/${UUID_KEY}`)).toBe(UUID_KEY);
    expect(toSkillIconWriteValue(`/media/${UUID_KEY}`)).toBe(UUID_KEY);
    expect(toSkillIconWriteValue(UUID_KEY)).toBe(UUID_KEY);
    expect(toSkillIconWriteValue('https://cdn.example/icon.svg')).toBe(
      'https://cdn.example/icon.svg'
    );
  });

  it('round-trips read → write for base64 SVG and refuses opaque data URIs', () => {
    const read = normalizeSkillIconSvg(INLINE_SVG_BASE64_DATA_URI);
    expect(read).toBe(INLINE_SVG_BASE64_DATA_URI);
    expect(toSkillIconWriteValue(read)).toBe(INLINE_SVG);

    const png = 'data:image/png;base64,AAAA';
    expect(normalizeSkillIconSvg(png)).toBe(png);
    expect(toSkillIconWriteValue(png)).toBeNull();

    expect(toSkillIconWriteValue(`data:image/svg+xml;base64,${btoa('not-svg')}`)).toBeNull();
    expect(toSkillIconWriteValue('data:image/svg+xml;base64,!!!')).toBeNull();
  });

  it('returns null for empty, unknown and legacy Vite icon URLs', () => {
    expect(toSkillIconWriteValue('')).toBeNull();
    expect(toSkillIconWriteValue(undefined)).toBeNull();
    expect(toSkillIconWriteValue('   ')).toBeNull();
    expect(toSkillIconWriteValue('/assets/react-Ab12cd34.svg')).toBeNull();
    expect(toSkillIconWriteValue('/icons/react.svg')).toBeNull();
    expect(toSkillIconWriteValue('react')).toBeNull();
    expect(toSkillIconWriteValue('data:image/svg+xml;utf8,not-svg')).toBeNull();
    expect(toSkillIconWriteValue('data:image/svg+xml;utf8,%E0%A4%A')).toBeNull();
  });

  it('writes only name/iconSvg/invertInDark and omits legacy fields', () => {
    const legacyTechnology = {
      name: 'React',
      iconSvg: 'https://cdn.example/react.svg',
      invertInDark: false,
      iconFilter: 'invert(1)',
      techKey: 'react-legacy',
      invertInDarkOverride: true,
    } as unknown as SkillTechnology;

    const dto = toSkillTechnologyDto(legacyTechnology);
    expect(dto).toEqual({
      name: 'React',
      iconSvg: 'https://cdn.example/react.svg',
      invertInDark: false,
    });
    expect(dto).not.toHaveProperty('techKey');
    expect(dto).not.toHaveProperty('invertInDarkOverride');
    expect(dto).not.toHaveProperty('iconFilter');
  });

  it('converts data-URI icons back to inline SVG on write', () => {
    const dto = toSkillTechnologyDto({
      name: 'Inline',
      iconSvg: INLINE_SVG_DATA_URI,
    });
    expect(dto).toEqual({ name: 'Inline', iconSvg: INLINE_SVG });
  });

  it('omits invertInDark when it is undefined', () => {
    const dto = toSkillTechnologyDto({
      name: 'React',
      iconSvg: 'https://cdn.example/react.svg',
    });
    expect(dto).toEqual({ name: 'React', iconSvg: 'https://cdn.example/react.svg' });
    expect(dto).not.toHaveProperty('invertInDark');
  });

  it('throws for a blank name', () => {
    expect(() =>
      toSkillTechnologyDto({ name: '   ', iconSvg: 'https://cdn.example/react.svg' })
    ).toThrow(/name/i);
    expect(() => toSkillTechnologyDto({ iconSvg: 'https://cdn.example/react.svg' })).toThrow(
      /name/i
    );
  });

  it('throws when the icon is not server-writable', () => {
    expect(() =>
      toSkillTechnologyDto({ name: 'React', iconSvg: '/assets/react-Ab12cd34.svg' })
    ).toThrow(/iconSvg/i);
    expect(() => toSkillTechnologyDto({ name: 'React', iconSvg: 'react' })).toThrow(/iconSvg/i);
  });

  it('builds a category upsert DTO', () => {
    const dto = toSkillCategoryUpsertDto({
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [
        { name: 'React', iconSvg: 'https://cdn.example/react.svg', invertInDark: true },
        { name: 'Inline', iconSvg: INLINE_SVG_DATA_URI },
      ],
    });
    expect(dto).toEqual({
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [
        { name: 'React', iconSvg: 'https://cdn.example/react.svg', invertInDark: true },
        { name: 'Inline', iconSvg: INLINE_SVG },
      ],
    });
  });
});
