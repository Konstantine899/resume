// Public-API hygiene (admin-about-refactor WU-3, admin-about-table WU-15;
// E2 §4.6; SPEC R-9 "баррель-пины").
//
// The barrel may only re-export symbols that have a production consumer
// at the BARREL level. The legacy localStorage persistence service and
// client-side CRUD/reset actions were removed with the server-backed
// About migration; `createAboutSeed` stays as a test/Storybook fixture
// export only. Types are erased at runtime and are not assertable here.

import { describe, expect, it } from 'vitest';

import * as publicApi from './index';

const DEAD_EXPORTS = [
  'selectAboutContent',
  'ABOUT_CONTENT_STORAGE_KEY',
  'readAboutContent',
  'persistAboutContent',
  'removeAboutContent',
  'aboutContentReducer',
  'resetToDefaults',
  'updateAboutContent',
  'updateAboutPortrait',
  'AboutContentRootState',
] as const;

const LIVE_EXPORTS = ['createAboutSeed', 'AboutEditorList'] as const;

describe('AdminAbout public API (SPEC R-9)', () => {
  it.each(DEAD_EXPORTS)('%s is no longer exported (zero barrel consumers)', (name) => {
    expect(publicApi).not.toHaveProperty(name);
  });

  it.each(LIVE_EXPORTS)('%s stays part of the public API', (name) => {
    expect(publicApi).toHaveProperty(name);
  });
});
