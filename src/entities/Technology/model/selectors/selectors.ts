// Technology selectors (E2 §4.1 — server-backed read model).
//
// The slice key may be absent from state (bare tests, Storybook without a
// StoreProvider): a missing slice reads as an empty catalog (never throws).

import { createSelector } from '@reduxjs/toolkit';
import type { Technology, TechnologyRootState } from '../types/types';

// Module-level sentinel: a fresh `[]` on every call would break
// useSelector referential stability when the slice is absent.
const EMPTY_TECHNOLOGIES: Technology[] = [];

export const selectAllTechnologies = (state: TechnologyRootState): Technology[] =>
  state.technologies ?? EMPTY_TECHNOLOGIES;

/** Catalog keys in display order — the admin toggle/option source (D2). */
export const selectTechnologyKeys = createSelector([selectAllTechnologies], (technologies) =>
  technologies.map((tech) => tech.key)
);
