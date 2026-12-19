// ContactContent selectors (plan Contact CRUD §4, E2 §4.5).

import type { ContactContent } from '@/entities/ContactContent';
import { apiSlice, type ContactContentDto } from '@/shared/api';
import type { ContactContentRootState } from '../types/types';

/** Nullable: `null` means "nothing loaded yet" — never a production seed. */
export const selectContactContent = (state: ContactContentRootState): ContactContent | null =>
  state.contactContent ?? null;

/** Status/error/cached payload of the `getContactContent` query (editor load gate). */
export interface ContactQueryState {
  status?: string;
  error?: unknown;
  /**
   * The cached payload of the last successful load. `undefined` means "no
   * successful load yet"; `null` is a genuine empty server document.
   *
   * A background refetch (tag invalidation after a save, refetchOnFocus /
   * refetchOnReconnect) sets `status` back to `pending` (or `rejected` on a
   * failed refresh) while keeping this value, so consumers must gate the
   * editor on "has ever loaded", not on the raw status.
   */
  data?: ContactContentDto | null;
}

type ApiRootState = Parameters<ReturnType<typeof apiSlice.endpoints.getContactContent.select>>[0];

/**
 * Built once: `endpoint.select()` creates a fresh memoized selector per call,
 * so calling it inside the selector would return a new result object on every
 * invocation (React-Redux "selector returned a different result" warning).
 */
const contactQuerySelector = apiSlice.endpoints.getContactContent.select();

/**
 * The slice is `null` both before the first load and for a genuine null
 * server document, so the editor reads the query state: only a successful
 * load (`data !== undefined`, `null` included) may open the editor, and the
 * cached `data` survives a refetch so the editor is not replaced.
 */
export const selectContactQuery = (state: ContactContentRootState): ContactQueryState =>
  contactQuerySelector(state as unknown as ApiRootState) as ContactQueryState;
