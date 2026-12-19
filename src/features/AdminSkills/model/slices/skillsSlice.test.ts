// skillsSlice tests (E2 §4.3 — server-backed read model).
//
// The slice starts empty, is populated ONLY by `getSkills` success (DTOs
// adapted via the entity adapter) or by `setAll`, and has no localStorage
// hydration, seed fallback, UI CRUD reducers or reset. A failed refetch
// keeps the previously loaded skills.

import { describe, expect, it, vi } from 'vitest';

import type { PublicSkillCategoryDto } from '@/shared/api';
import { SKILLS_DATA, type SkillCategoryData } from '@/entities/Skill';
import { setAll, skillsReducer } from './skillsSlice';

const INITIAL_STATE = skillsReducer(undefined, { type: '@@INIT' });

const getSkillsFulfilled = (payload: PublicSkillCategoryDto[]) => ({
  type: 'api/executeQuery/fulfilled',
  payload,
  meta: {
    arg: {
      endpointName: 'getSkills',
      originalArgs: undefined,
      queryCacheKey: 'getSkills(undefined)',
      type: 'query',
    },
    requestId: 'skills-slice-test',
    requestStatus: 'fulfilled',
    fulfilledTimeStamp: Date.now(),
  },
});

const getSkillsRejected = () => ({
  type: 'api/executeQuery/rejected',
  payload: { status: 500, data: { title: 'Server error' } },
  error: { message: 'Request failed' },
  meta: {
    arg: {
      endpointName: 'getSkills',
      originalArgs: undefined,
      queryCacheKey: 'getSkills(undefined)',
      type: 'query',
    },
    requestId: 'skills-slice-test',
    requestStatus: 'rejected',
    rejectedWithValue: true,
    condition: false,
    aborted: false,
  },
});

describe('skillsSlice initial state', () => {
  it('starts empty — no seed fallback', () => {
    expect(INITIAL_STATE).toEqual([]);
    expect(INITIAL_STATE).not.toEqual(SKILLS_DATA);
  });

  it('ignores a legacy localStorage envelope (no storage hydration)', () => {
    localStorage.setItem('resume.skills', JSON.stringify({ v: 1, data: SKILLS_DATA }));

    const state = skillsReducer(undefined, { type: '@@INIT' });

    expect(state).toEqual([]);
    localStorage.clear();
  });

  it('ignores legacy resetToDefaults actions', () => {
    const state = skillsReducer(undefined, { type: 'adminSkills/resetToDefaults' });
    expect(state).toEqual([]);
  });
});

describe('setAll', () => {
  it('replaces the state with the given categories', () => {
    const data: SkillCategoryData[] = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
      },
    ];
    expect(skillsReducer(INITIAL_STATE, setAll(data))).toBe(data);
  });

  it('can set an explicit empty collection (empty state, not seed)', () => {
    const data: SkillCategoryData[] = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
      },
    ];
    const loaded = skillsReducer(INITIAL_STATE, setAll(data));
    expect(skillsReducer(loaded, setAll([]))).toEqual([]);
  });
});

describe('getSkills.matchFulfilled', () => {
  it('adapts DTOs into domain categories', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const payload = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          { name: 'React', iconSvg: '<svg><circle/></svg>', invertInDark: true },
          {
            name: '',
            iconSvg: 'https://cdn.example/legacy.svg',
            techKey: 'preact',
            invertInDarkOverride: true,
          },
        ],
      },
      {
        category: 'backend',
        categoryName: 'Backend',
        technologies: [{ name: 'Node.js', iconSvg: 'https://cdn.example/node.svg' }],
      },
    ] as unknown as PublicSkillCategoryDto[];

    const state = skillsReducer(INITIAL_STATE, getSkillsFulfilled(payload));

    expect(state).toEqual([
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [
          {
            name: 'React',
            iconSvg: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg><circle/></svg>'),
            invertInDark: true,
          },
          { name: 'preact', iconSvg: 'https://cdn.example/legacy.svg', invertInDark: true },
        ],
      },
      {
        category: 'backend',
        categoryName: 'Backend',
        technologies: [{ name: 'Node.js', iconSvg: 'https://cdn.example/node.svg' }],
      },
    ]);
    warn.mockRestore();
  });

  it('filters unknown categories with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const payload: PublicSkillCategoryDto[] = [
      { category: 'mobile', categoryName: 'Mobile', technologies: [] },
      { category: 'backend', categoryName: 'Backend', technologies: [] },
    ];

    const state = skillsReducer(INITIAL_STATE, getSkillsFulfilled(payload));

    expect(state.map((category) => category.category)).toEqual(['backend']);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('mobile'));
    warn.mockRestore();
  });
});

describe('getSkills.matchRejected', () => {
  it('preserves the previously loaded skills instead of wiping them', () => {
    const loaded: SkillCategoryData[] = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
      },
    ];
    const state = skillsReducer(INITIAL_STATE, setAll(loaded));

    const next = skillsReducer(state, getSkillsRejected());

    expect(next).toBe(state);
    expect(next).toEqual(loaded);
  });
});

describe('removed UI CRUD actions', () => {
  it('leaves the state untouched for legacy slice actions', () => {
    const loaded: SkillCategoryData[] = [
      {
        category: 'frontend',
        categoryName: 'Frontend',
        technologies: [{ name: 'React', iconSvg: 'https://cdn.example/react.svg' }],
      },
    ];
    const state = skillsReducer(INITIAL_STATE, setAll(loaded));

    expect(
      skillsReducer(state, { type: 'adminSkills/deleteSkillCategory', payload: 'frontend' })
    ).toBe(state);
    expect(skillsReducer(state, { type: 'adminSkills/addSkillCategory', payload: {} })).toBe(state);
  });
});
