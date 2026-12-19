// Schema tests (server-backed skills, E2 §4.3).
// Expected values are independent literals — never recomputed the way
// the implementation computes them.

import { describe, expect, it } from 'vitest';

import { SKILLS_DATA } from '../constants';
import type { SkillCategoryData } from '../types/types';
import { SkillCategoryDataSchema } from './schema';

const VALID_CATEGORY: SkillCategoryData = {
  category: 'frontend',
  categoryName: 'Frontend',
  technologies: [
    { name: 'React', iconSvg: '/assets/react.svg' },
    { name: 'TypeScript', iconSvg: '/assets/typescript.svg', invertInDark: true },
    {
      name: 'Hugging Face',
      iconSvg: '/assets/hugging-face.svg',
      iconFilter: 'brightness(0) saturate(100%) invert(87%) sepia(99%) saturate(339%)',
    },
  ],
};

const categoryWithTechnology = (technology: Record<string, unknown>) => ({
  category: 'frontend' as const,
  categoryName: 'Frontend',
  technologies: [technology],
});

describe('SkillCategoryDataSchema', () => {
  it('accepts a valid category', () => {
    expect(SkillCategoryDataSchema.safeParse(VALID_CATEGORY).success).toBe(true);
  });

  it('output is assignable to SkillCategoryData (contract compatibility)', () => {
    const parsed = SkillCategoryDataSchema.parse(VALID_CATEGORY);
    const typed: SkillCategoryData = parsed;
    expect(typed.category).toBe('frontend');
  });

  it('rejects a category outside the SkillCategory union', () => {
    expect(
      SkillCategoryDataSchema.safeParse({ ...VALID_CATEGORY, category: 'mobile' }).success
    ).toBe(false);
  });

  it('rejects duplicate technology names inside one category (render key)', () => {
    const duplicate: SkillCategoryData = {
      category: 'frontend',
      categoryName: 'Frontend',
      technologies: [
        { name: 'React', iconSvg: '/a.svg' },
        { name: 'React', iconSvg: '/b.svg' },
      ],
    };
    expect(SkillCategoryDataSchema.safeParse(duplicate).success).toBe(false);
  });

  it('accepts name length 1 and 48 (server limits are inclusive)', () => {
    expect(
      SkillCategoryDataSchema.safeParse(
        categoryWithTechnology({ name: 'R', iconSvg: '/assets/r.svg' })
      ).success
    ).toBe(true);
    expect(
      SkillCategoryDataSchema.safeParse(
        categoryWithTechnology({ name: 'a'.repeat(48), iconSvg: '/assets/a.svg' })
      ).success
    ).toBe(true);
  });

  it('rejects an empty or whitespace-only name', () => {
    expect(
      SkillCategoryDataSchema.safeParse(
        categoryWithTechnology({ name: '', iconSvg: '/assets/react.svg' })
      ).success
    ).toBe(false);
    expect(
      SkillCategoryDataSchema.safeParse(
        categoryWithTechnology({ name: '   ', iconSvg: '/assets/react.svg' })
      ).success
    ).toBe(false);
  });

  it('rejects name longer than 48 chars', () => {
    expect(
      SkillCategoryDataSchema.safeParse(
        categoryWithTechnology({ name: 'a'.repeat(49), iconSvg: '/assets/x.svg' })
      ).success
    ).toBe(false);
  });

  it('rejects empty or whitespace-only iconSvg', () => {
    expect(
      SkillCategoryDataSchema.safeParse(categoryWithTechnology({ name: 'React', iconSvg: '' }))
        .success
    ).toBe(false);
    expect(
      SkillCategoryDataSchema.safeParse(categoryWithTechnology({ name: 'React', iconSvg: '   ' }))
        .success
    ).toBe(false);
  });

  it('strips legacy fields from the parsed output', () => {
    const parsed = SkillCategoryDataSchema.parse(
      categoryWithTechnology({
        name: 'React',
        iconSvg: '/assets/react.svg',
        techKey: 'react',
        invertInDarkOverride: true,
      } as never)
    );
    expect(parsed.technologies[0]).toEqual({ name: 'React', iconSvg: '/assets/react.svg' });
    expect(parsed.technologies[0]).not.toHaveProperty('techKey');
    expect(parsed.technologies[0]).not.toHaveProperty('invertInDarkOverride');
  });

  it('rejects iconFilter longer than 200 chars', () => {
    expect(
      SkillCategoryDataSchema.safeParse(
        categoryWithTechnology({
          name: 'React',
          iconSvg: '/a.svg',
          iconFilter: `brightness(0) ${'x'.repeat(200)}`,
        })
      ).success
    ).toBe(false);
  });

  it('accepts the full SKILLS_DATA seed (seed/schema drift guard)', () => {
    const parsed = SkillCategoryDataSchema.array().safeParse(SKILLS_DATA);
    expect(parsed.success).toBe(true);
  });
});
