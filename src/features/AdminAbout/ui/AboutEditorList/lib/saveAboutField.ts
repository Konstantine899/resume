// ============================================
// saveAboutField — the merged-save seams (admin-about-table WU-2 + WU-12)
// ============================================
//
// E2 §4.6: the About document is server-backed. The injected persist seam
// receives the FULL merged document, validates it against AboutContentSchema,
// builds the flat UpdateAboutContentInput (PublicAboutDto + required
// expectedUpdatedAt) and dispatches the PUT /about mutation. No slice write
// and no localStorage persistence live behind these helpers.

import type { AboutContent } from '@/entities/AboutContent';

import {
  toMergedDocument,
  withAddedRow,
  withRemovedRow,
  type AboutFieldValueOf,
  type AboutRowField,
  type AboutRowPayload,
  type EditAboutField,
} from './fieldSchemas';

/**
 * Persist seam injected by the caller. The caller owns schema validation and
 * the full-document PUT (`updateAboutContent` with `expectedUpdatedAt`).
 */
export type AboutPersist = (doc: AboutContent) => Promise<boolean>;

/**
 * Persist `base` with ONE field replaced. Returns the merged document on
 * success or `null` on a failed write — the caller keeps its form open and
 * the persist seam already surfaced/toasted the RFC 7807 error.
 */
export const persistMergedAboutField = async <F extends EditAboutField>(
  base: AboutContent,
  field: F,
  value: AboutFieldValueOf<F>,
  persist: AboutPersist
): Promise<AboutContent | null> => {
  const merged = toMergedDocument(base, field, value);
  return (await persist(merged)) ? merged : null;
};

/** Persist `base` with the added row appended (SPEC R-2). */
export const persistAddedAboutRow = async (
  base: AboutContent,
  payload: AboutRowPayload,
  persist: AboutPersist
): Promise<AboutContent | null> => {
  const merged = withAddedRow(base, payload);
  return (await persist(merged)) ? merged : null;
};

/** Persist `base` with the row removed (SPEC R-3). */
export const persistRemovedAboutRow = async (
  base: AboutContent,
  field: AboutRowField,
  persist: AboutPersist
): Promise<AboutContent | null> => {
  const merged = withRemovedRow(base, field);
  return (await persist(merged)) ? merged : null;
};
