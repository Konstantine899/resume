// Public-API + locale hygiene (admin-jobs-refactor WU-8 / SPEC R-8, E2 §4.4).
//
// The barrel may only re-export symbols that have a production consumer. The
// legacy storage service and client-side CRUD helpers were removed with the
// RTK Query migration (E2 §4.4), so they are gone from `index.ts`.
// `adminJobPosition` (no En/Ru suffix) is retired; the form labels two inputs
// with `adminJobPositionEn`/`adminJobPositionRu` and never asked for the
// single-label key.

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import * as publicApi from './index';

const DEAD_EXPORTS = [
  'toggleCurrent',
  'applyJobToggle',
  'resetToDefaults',
  'removeJobs',
  'selectJobById',
  'selectCurrentJob',
  'addJob',
  'applyJobUpdate',
  'deleteJob',
  'makeJobRecord',
  'updateJob',
  'JOBS_STORAGE_KEY',
  'persistJobs',
  'readJobs',
] as const;

const LIVE_EXPORTS = [
  'jobsReducer',
  'setAll',
  'createJobsSeed',
  'selectAllJobs',
  'selectSortedJobs',
  'JobForm',
  'JobsList',
  // job-field-edit WU-2
  'FieldEditForm',
  'EDIT_FIELD_LABEL_KEYS',
] as const;

const LOCALES_DIR = resolve(__dirname, '../../shared/lib/i18n/locales');

const readLocale = (name: 'en' | 'ru'): Record<string, string> =>
  JSON.parse(readFileSync(join(LOCALES_DIR, `${name}.json`), 'utf8'));

describe('AdminJobs public API (SPEC R-8 / E2 §4.4)', () => {
  it.each(DEAD_EXPORTS)('%s is no longer exported (zero production consumers)', (name) => {
    expect(publicApi).not.toHaveProperty(name);
  });

  it.each(LIVE_EXPORTS)('%s stays part of the public API', (name) => {
    expect(publicApi).toHaveProperty(name);
  });
});

describe('retired adminJobPosition locale key (SPEC R-8)', () => {
  it('is deleted from both locales', () => {
    expect(readLocale('en')).not.toHaveProperty('adminJobPosition');
    expect(readLocale('ru')).not.toHaveProperty('adminJobPosition');
  });

  it('keeps the suffixed labels the form actually renders', () => {
    for (const name of ['adminJobPositionEn', 'adminJobPositionRu']) {
      expect(readLocale('en'), `en ${name}`).toHaveProperty(name);
      expect(readLocale('ru'), `ru ${name}`).toHaveProperty(name);
    }
  });
});

describe('E2 §4.4 job error locale keys', () => {
  it('retires the legacy localStorage persist error key', () => {
    expect(readLocale('en')).not.toHaveProperty('adminJobPersistError');
    expect(readLocale('ru')).not.toHaveProperty('adminJobPersistError');
  });

  it('keeps the save/delete problem toast keys in both locales', () => {
    for (const name of [
      'adminJobSaved',
      'adminJobSaveError',
      'adminJobDeleted',
      'adminJobDeleteError',
    ]) {
      expect(readLocale('en'), `en ${name}`).toHaveProperty(name);
      expect(readLocale('ru'), `ru ${name}`).toHaveProperty(name);
    }
  });
});
