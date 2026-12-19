// skills selectors tests (E2 §4.3 — R-10: the vitrina selector hides empty
// categories, the admin selector shows ALL of them; a missing slice reads as
// an empty collection).

import { describe, expect, it } from 'vitest';

import { SKILLS_DATA, type SkillCategoryData } from '@/entities/Skill';
import type { AdminSkillsRootState } from '../types/types';
import { selectAllSkillsData, selectSkillCategoryById, selectSkillsData } from './selectors';

const state = (data: SkillCategoryData[]): AdminSkillsRootState => ({ adminSkills: data });

const WITH_EMPTY: SkillCategoryData[] = [
  ...SKILLS_DATA,
  { category: 'methodologies', categoryName: 'Methodologies', technologies: [] },
];

describe('selectAllSkillsData', () => {
  it('returns every category including empty ones (admin read path)', () => {
    expect(selectAllSkillsData(state(WITH_EMPTY))).toHaveLength(SKILLS_DATA.length + 1);
  });

  it('returns [] when the slice is missing from state', () => {
    expect(selectAllSkillsData({} as AdminSkillsRootState)).toEqual([]);
  });

  it('returns [] when the slice is undefined', () => {
    expect(
      selectAllSkillsData({ adminSkills: undefined } as unknown as AdminSkillsRootState)
    ).toEqual([]);
  });

  it('reads a full state collection as-is', () => {
    const data: SkillCategoryData[] = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'React', iconSvg: 'react' }],
      },
    ];
    expect(selectAllSkillsData(state(data))).toBe(data);
  });
});

describe('selectSkillsData', () => {
  it('hides empty categories from the vitrina (R-10)', () => {
    const result = selectSkillsData(state(WITH_EMPTY));
    expect(result).toHaveLength(SKILLS_DATA.length);
    expect(result.some((category) => category.category === 'methodologies')).toBe(false);
  });

  it('returns a stable reference for an unchanged state (memoized)', () => {
    const input = state(SKILLS_DATA);

    expect(selectSkillsData(input)).toBe(selectSkillsData(input));
  });

  it('keeps categories that still have technologies', () => {
    expect(selectSkillsData(state(SKILLS_DATA)).map((c) => c.category)).toEqual(
      SKILLS_DATA.map((c) => c.category)
    );
  });

  it('returns [] for a missing slice', () => {
    expect(selectSkillsData({} as AdminSkillsRootState)).toEqual([]);
  });

  it('returns [] for an empty store collection', () => {
    expect(selectSkillsData(state([]))).toEqual([]);
  });
});

describe('selectSkillCategoryById', () => {
  it('finds a category by its union key', () => {
    expect(selectSkillCategoryById(state(SKILLS_DATA), 'backend')?.categoryName).toBe('Backend');
  });

  it('returns undefined for an unknown key', () => {
    expect(selectSkillCategoryById(state(SKILLS_DATA), 'mobile')).toBeUndefined();
  });

  it('returns undefined for a missing slice', () => {
    expect(selectSkillCategoryById({} as AdminSkillsRootState, 'frontend')).toBeUndefined();
  });
});
