// ============================================
// technologies slice — Technology catalog read-model (E2 §4.1)
// ============================================
//
// Server-backed read model: the slice starts empty and is populated ONLY by
// the `getTechnologies` query success (DTO → domain via the entities adapter)
// or by `setAll`. There is no localStorage hydration, no seed fallback and no
// UI-driven CRUD reducer — writer paths go through RTK Query mutations
// (`upsertTechnology` / `deleteTechnology`) and the subsequent tag
// invalidation refetch.
//
// `matchRejected` intentionally has NO handler: a failed refetch keeps the
// previously loaded catalog instead of wiping it.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { apiSlice } from '@/shared/api';
import { adaptTechnology } from '../../lib/adapters';
import type { Technology } from '../types/types';

const technologiesSlice = createSlice({
  name: 'technologies',
  initialState: [] as Technology[],
  reducers: {
    setAll(_state, action: PayloadAction<Technology[]>) {
      return action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(apiSlice.endpoints.getTechnologies.matchFulfilled, (_state, action) =>
      action.payload.map(adaptTechnology)
    );
  },
});

export const { setAll } = technologiesSlice.actions;

export const technologiesReducer: typeof technologiesSlice.reducer = technologiesSlice.reducer;
