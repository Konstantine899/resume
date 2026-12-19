// Public-API hygiene (barrel-hygiene #301 / gold standard: admin-jobs-refactor
// WU-8, admin-contact-refactor WU-3).
//
// E2 §4.3 made skills server-backed: the legacy localStorage helpers/module
// and the slice CRUD actions are gone from the barrel; the barrel carries
// only the live read selector and the three editor UI components.

import { describe, expect, it } from 'vitest';

import * as publicApi from './index';

const DEAD_EXPORTS = [
  // selectors — HomePage deep-imports model/selectors
  'selectSkillCategoryById',
  'selectSkillsData',
  // slice actions + reducer — storeReducers deep-imports skillsSlice
  'addSkillCategory',
  'addTechnology',
  'deleteSkillCategory',
  'deleteTechnology',
  'resetToDefaults',
  'updateSkillCategory',
  'updateTechnology',
  'skillsReducer',
  // types (erased at runtime — absence-only pins)
  'AdminSkillsRootState',
  'SkillCategoryFormProps',
  'SkillsEditorListProps',
  'TechnologyFormProps',
] as const;

const LIVE_EXPORTS = [
  'selectAllSkillsData',
  'SkillCategoryForm',
  'SkillsEditorList',
  'TechnologyForm',
] as const;

describe('AdminSkills public API (#301 barrel hygiene)', () => {
  it.each(DEAD_EXPORTS)('%s is no longer exported (zero barrel consumers)', (name) => {
    expect(publicApi).not.toHaveProperty(name);
  });

  it.each(LIVE_EXPORTS)('%s stays part of the public API', (name) => {
    expect(publicApi).toHaveProperty(name);
  });
});
