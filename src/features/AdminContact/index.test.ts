// Public-API hygiene (admin-contact-refactor WU-3 / SPEC R-3, E2 §4.5).
//
// E2 §4.5 retired the localStorage persistence surface and the legacy
// client-side document actions: only the test/Storybook seed factory and
// the editor form remain consumer-facing barrel exports.

import { describe, expect, it } from 'vitest';

import * as publicApi from './index';

const DEAD_EXPORTS = [
  'selectContactContent',
  'CONTACT_CONTENT_STORAGE_KEY',
  'readContactContent',
  'persistContactContent',
  'removeContactContent',
  'contactContentReducer',
  'resetToDefaults',
  'updateContactContent',
  'upsertContactTableRow',
  'removeContactTableRow',
  'resetContactTable',
  'ContactContentRootState',
] as const;

const LIVE_EXPORTS = ['createContactSeed', 'ContactEditorForm'] as const;

describe('AdminContact public API (SPEC R-3, E2 §4.5)', () => {
  it.each(DEAD_EXPORTS)('%s is no longer exported (zero barrel consumers)', (name) => {
    expect(publicApi).not.toHaveProperty(name);
  });

  it.each(LIVE_EXPORTS)('%s stays part of the public API', (name) => {
    expect(publicApi).toHaveProperty(name);
  });
});
