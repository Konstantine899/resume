// ============================================
// aboutContent slice — server-backed About read model (E2 §4.6)
// ============================================
//
// Server-backed read model: the slice starts empty (null = nothing loaded)
// and is populated ONLY by the `getPublicAbout` query success (DTO →
// domain via the entity adapter) or by `setDocument`. There is no
// localStorage hydration, no production seed fallback and no UI-driven CRUD
// or reset reducer — writer paths go through the RTK Query
// `updateAboutContent` mutation and the subsequent tag invalidation refetch.
//
// `matchRejected` intentionally has NO handler: a failed refetch keeps the
// previously loaded document instead of wiping it.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { adaptAboutContent, type AboutContent } from '@/entities/AboutContent';
import { apiSlice } from '@/shared/api';

const aboutContentSlice = createSlice({
  name: 'aboutContent',
  initialState: null as AboutContent | null,
  reducers: {
    setDocument(_state, action: PayloadAction<AboutContent | null>) {
      return action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(apiSlice.endpoints.getPublicAbout.matchFulfilled, (_state, action) =>
      adaptAboutContent(action.payload)
    );
  },
});

export const { setDocument } = aboutContentSlice.actions;

export const aboutContentReducer: typeof aboutContentSlice.reducer = aboutContentSlice.reducer;
