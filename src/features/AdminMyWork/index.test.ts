// Public-API hygiene (admin-mywork-refactor WU-6 / SPEC R-7; E2 §4.2).
//
// The barrel may only re-export symbols that have a production consumer.
// The legacy localStorage storage service (persistProjects / readProjects /
// PROJECTS_STORAGE_KEY / removeProjects) and the slice's client-side CRUD
// helpers + resetToDefaults were deleted with the server-backed migration
// (E2 §4.2): the slice starts empty and is hydrated ONLY by the `getProjects`
// query. `src/features/AdminMyWork/index.test.ts` pins the live runtime set
// so a future barrel-bloat regression fails CI.
//
// Precedent: `src/features/AdminJobs/index.test.ts` (admin-jobs-refactor
// WU-8). `createProjectsSeed` still exists as a test/Storybook fixture
// (`model/services/seed.ts`) but has no barrel consumer, so it stays dead
// at the barrel level.

import { describe, expect, it } from 'vitest';

import * as publicApi from './index';

const DEAD_EXPORTS = [
  'selectFeaturedProjects',
  'selectProjectById',
  'createProjectsSeed',
  'PROJECTS_STORAGE_KEY',
  'readProjects',
  'persistProjects',
  'removeProjects',
  'addProject',
  'deleteProject',
  'makeProjectRecord',
  'makeUpdatePatch',
  'resetToDefaults',
  'updateProject',
  'setAll',
  'MyWorkEditorListProps',
  'ProjectFormProps',
] as const;

const LIVE_EXPORTS = [
  'selectAllProjects',
  'myWorkReducer',
  'FieldEditForm',
  'MyWorkEditorList',
  'ProjectForm',
] as const;

describe('AdminMyWork public API (SPEC R-7)', () => {
  it('exports exactly the pinned live runtime set', () => {
    expect(Object.keys(publicApi).sort()).toEqual([...LIVE_EXPORTS].sort());
  });

  it.each(DEAD_EXPORTS)('%s is no longer exported (zero production consumers)', (name) => {
    expect(publicApi).not.toHaveProperty(name);
  });

  it.each(LIVE_EXPORTS)('%s stays part of the public API', (name) => {
    expect(publicApi).toHaveProperty(name);
  });
});
