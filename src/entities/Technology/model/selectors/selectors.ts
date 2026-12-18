// Technology selectors (E2 §4.1 — server-backed read model).
//
// The slice key may be absent from state (bare tests, Storybook without a
// StoreProvider): a missing slice reads as an empty catalog (never throws).

import type { Technology, TechnologyRootState } from '../types/types';

export const selectAllTechnologies = (state: TechnologyRootState): Technology[] =>
  state.technologies ?? [];

/** Catalog keys in display order — the admin toggle/option source (D2). */
export const selectTechnologyKeys = (state: TechnologyRootState): string[] =>
  selectAllTechnologies(state).map((tech) => tech.key);
