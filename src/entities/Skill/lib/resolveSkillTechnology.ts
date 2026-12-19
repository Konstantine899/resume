// ============================================
// resolveSkillTechnology — total name normalizer (E2 §4.3)
// ============================================
//
// Skills are name-backed now: there is no catalog link (`techKey`) to
// resolve against. The resolver stays total over the domain record and
// guarantees `name` is a string so the vitrina never renders
// `alt={undefined}` (D6).

import type { SkillTechnology } from '../model/types/types';

/**
 * A record that went through the resolver — `name` is ALWAYS a string.
 *
 * The vitrina renders `alt={tech.name}` and `<span>{tech.name}</span>`;
 * with an optional name a sparse record produced `<img>` WITHOUT an alt
 * attribute and an empty label (D6, axe `image-alt` on /).
 */
export type ResolvedSkillTechnology = SkillTechnology & { name: string };

export const resolveSkillTechnology = (technology: SkillTechnology): ResolvedSkillTechnology => ({
  ...technology,
  name: technology.name ?? '',
});
