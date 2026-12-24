// ============================================
// Technology Entity - Types
// ============================================

/**
 * One catalog record — TechIcon parity: `key` replaces the old dictionary
 * key of TECH_ICONS and is the identity referenced by `Project.techIcons`.
 */
export interface Technology {
  /** Slug key referenced by projects ('react' | 'nextjs' | …). */
  key: string;
  /** Optional local seed/display label; not a server DTO field (wire DTO carries no `name`). */
  name?: string;
  /** Absolute https:// icon URL (devicon CDN and alike). */
  url: string;
  /** Apply the dark-theme invert filter (parity with the old TECH_ICONS flag). */
  invertInDark?: boolean;
}

/**
 * The slice key may be ABSENT from state (bare tests, Storybook without a
 * StoreProvider): selectors read an empty catalog until the server-backed
 * `getTechnologies` query populates the slice.
 */
export interface TechnologyRootState {
  technologies?: Technology[];
}
