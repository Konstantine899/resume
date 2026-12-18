import { describe, expect, it, vi } from 'vitest';
import type { PublicSkillCategoryDto } from '@/shared/api';

import {
  DEFAULT_SKILL_ICON,
  adaptSkillCategories,
  adaptSkillTechnology,
  normalizeSkillIconSvg,
  toSkillCategoryUpsertDto,
  toSkillTechnologyDto,
} from './adapters';
import type { SkillTechnology } from '../model/types/types';

const UUID_KEY = '2f1c9a7e-4b3d-4c8f-9a1b-7d6e5f4a3b2c.svg';

describe('Skill adapters', () => {
  it('maps a category list and keeps legacy fields on read', () => {
    const categories = adaptSkillCategories([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'React', iconSvg: 'react', invertInDark: true },
          {
            name: 'Legacy',
            iconSvg: '<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>',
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
          { name: 'React', iconSvg: 'react', invertInDark: true },
          {
            name: 'Legacy',
            iconSvg:
              'data:image/svg+xml;utf8,' +
              encodeURIComponent('<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>'),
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

  it('normalizes icon sources: inline svg, media key, http(s), default', () => {
    expect(normalizeSkillIconSvg('<svg><circle/></svg>')).toBe(
      'data:image/svg+xml;utf8,' + encodeURIComponent('<svg><circle/></svg>')
    );
    expect(normalizeSkillIconSvg(UUID_KEY)).toContain('/media/');
    expect(normalizeSkillIconSvg(UUID_KEY)).toContain(UUID_KEY);
    expect(normalizeSkillIconSvg('https://cdn.example/icon.svg')).toBe(
      'https://cdn.example/icon.svg'
    );
    expect(normalizeSkillIconSvg('data:image/svg+xml;base64,AAAA')).toBe(
      'data:image/svg+xml;base64,AAAA'
    );
    expect(normalizeSkillIconSvg('')).toBe(DEFAULT_SKILL_ICON);
    expect(normalizeSkillIconSvg(undefined)).toBe(DEFAULT_SKILL_ICON);
  });

  it('maps legacy techKey→name and invertInDarkOverride→invertInDark on read', () => {
    const adapted = adaptSkillTechnology({
      name: '',
      iconSvg: 'react',
      techKey: 'react',
      invertInDarkOverride: true,
    } as never);
    expect(adapted).toEqual({ name: 'react', iconSvg: 'react', invertInDark: true });

    const fromKey = adaptSkillTechnology({
      iconSvg: 'react',
      techKey: 'react',
    } as never);
    expect(fromKey.name).toBe('react');
  });

  it('writes only name/iconSvg/invertInDark (D2)', () => {
    const technology: SkillTechnology = {
      name: 'React',
      iconSvg: 'react',
      invertInDark: false,
      iconFilter: 'invert(1)',
      techKey: 'react-legacy',
      invertInDarkOverride: true,
    };

    const dto = toSkillTechnologyDto(technology);
    expect(dto).toEqual({ name: 'React', iconSvg: 'react', invertInDark: true });
    expect(dto).not.toHaveProperty('techKey');
    expect(dto).not.toHaveProperty('iconFilter');
  });

  it('builds a category upsert DTO', () => {
    const dto = toSkillCategoryUpsertDto({
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [{ name: 'React', iconSvg: 'react' }],
    });
    expect(dto).toEqual({
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [{ name: 'React', iconSvg: 'react' }],
    });
  });

  it('accepts a normal public category DTO', () => {
    const dto: PublicSkillCategoryDto = {
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [{ name: 'React', iconSvg: 'react' }],
    };
    expect(adaptSkillCategories([dto])).toHaveLength(1);
  });
});
