// Seed guard: the fallback seed ships with empty images — project media is
// served from DB-backed media keys, and legacy static /images/projects assets
// plus the static-copy pipeline were retired.
import { describe, expect, it } from 'vitest';

import { PROJECTS } from './constants';

describe('PROJECTS seed images', () => {
  it('ships with empty fallback images', () => {
    for (const project of PROJECTS) {
      expect(project.image, `${project.id}/${project.title}`).toBe('');
    }
  });
});
