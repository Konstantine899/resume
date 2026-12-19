// ============================================
// contactContent slice — server-backed Contact read model (E2 §4.5)
// ============================================
//
// Server-backed read model: the slice starts empty (null = nothing loaded)
// and is populated ONLY by the `getContactContent` query success (DTO →
// domain via the entity adapter) or by `setDocument`. There is no
// localStorage hydration, no production seed fallback and no UI-driven CRUD
// reducer — writer paths go through the RTK Query `updateContactContent`
// mutation and the subsequent tag invalidation refetch.
//
// `matchRejected` intentionally has NO handler: a failed refetch keeps the
// previously loaded document instead of wiping it.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import {
  adaptContactContent,
  type ContactContent,
  type ContactSocialLink,
  type LocalizedText,
} from '@/entities/ContactContent';
import { apiSlice } from '@/shared/api';

/** The two localized-string tables (ContactRowForm caps live on these only). */
export type ContactTextTableRow = 'texts' | 'formTexts';

/** The three editable tables of the Contact document (contact-rows-crud + contact-social-crud). */
export type ContactTableRow = ContactTextTableRow | 'socials';

/** Value shape per table: texts/formTexts hold locales, socials holds {name, href}. */
export type ContactTableValue = LocalizedText | ContactSocialLink;

/**
 * Document field backing a table id: texts/formTexts are field-identical,
 * the socials TABLE lives under the `socialLinks` document field (S1/S5).
 */
export const contactTableField = (table: ContactTableRow): 'texts' | 'formTexts' | 'socialLinks' =>
  table === 'socials' ? 'socialLinks' : table;

const contactContentSlice = createSlice({
  name: 'contactContent',
  initialState: null as ContactContent | null,
  reducers: {
    setDocument(_state, action: PayloadAction<ContactContent | null>) {
      return action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(apiSlice.endpoints.getContactContent.matchFulfilled, (_state, action) =>
      adaptContactContent(action.payload)
    );
  },
});

export const { setDocument } = contactContentSlice.actions;

export const contactContentReducer: typeof contactContentSlice.reducer =
  contactContentSlice.reducer;
