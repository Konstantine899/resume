// ============================================
// AboutContent — FSD contract (plan About CRUD §5, E2 §4.6)
// ============================================
//
// The contract BOTH sides import: the display feature receives it as a
// prop, the admin feature owns it in the store. Cross-feature imports
// are banned (features → features), so the types live here, in entities.
// `LocalizedText` comes from `shared` for the same reason: Contact's
// contract must reuse it without an entities → entities hop.

import type { LocalizedText } from '@/shared/lib/i18n/types';

/** i18n keys of the four KNOWN stat lines rendered by the About section. */
export type StatKey = 'aboutStatYears' | 'aboutStatProjects' | 'aboutStatUsers' | 'aboutStatRemote';

/**
 * The editable document of the About section (contract v3, SPEC E-1..E-5).
 * - `fullName` — the page h1 (a proper name: not localized, RU only).
 * - `descriptions` — pitch paragraphs in document order (0..n, ≤600 per
 *   locale).
 * - `stats` — OPEN record of stat strings in insertion order: the four
 *   `StatKey` records are the known subset, custom keys are added by
 *   the admin. Vitrina renders every entry (custom keys show the value).
 * - `statLabels` — labels for CUSTOM stat keys only (known keys are i18n);
 *   written together with the stat, removed together with it.
 * - `ctaLabel` — the "Hire Me" link text; `null` = the row was deleted
 *   (the vitrina hides the link).
 * - `portrait` — path of the portrait file; the vitrina falls back to the
 *   static asset when absent.
 * - `stack` — selected Technology catalog keys (slug, ≤20) in document
 *   order (contract v3, epic about-admin-sections). Optional on legacy
 *   documents: `undefined` is read as `[]` (no seed fallback). Only KEYS
 *   are stored: the `name ?? key` resolve lives in features (FSD:
 *   entities → entities is banned).
 * v3 is a SUPERSET of v1/v2: a legacy document validates as-is — no migration.
 * `updatedAt` is deliberately NOT part of the domain document (E2 §4.6):
 * the server version lives on the wire DTOs, never in the store contract.
 */
export interface AboutContent {
  fullName: string;
  descriptions: LocalizedText[];
  stats: Record<string, LocalizedText>;
  statLabels?: Record<string, LocalizedText>;
  ctaLabel: LocalizedText | null;
  portrait?: string;
  /** Selected Technology keys in document order (v3); absent is read as []. */
  stack?: string[];
}
