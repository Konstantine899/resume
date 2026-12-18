// ============================================
// myWork slice — Projects read-model (E2 §4.2)
// ============================================
//
// Server-backed read model: the slice starts empty and is populated ONLY by
// the `getProjects` query success (DTO → domain via the entities adapter) or
// by `setAll`. There is no localStorage hydration, no seed fallback and no
// UI-driven CRUD reducer — writer paths go through RTK Query mutations and
// the subsequent tag invalidation refetch.
//
// `matchRejected` intentionally has NO handler: a failed refetch keeps the
// previously loaded projects instead of wiping them.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { Project } from '@/entities/Project';
import { adaptProject } from '@/entities/Project';
import { apiSlice } from '@/shared/api';

const myWorkSlice = createSlice({
  name: 'myWork',
  initialState: [] as Project[],
  reducers: {
    setAll(_state, action: PayloadAction<Project[]>) {
      return action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(apiSlice.endpoints.getProjects.matchFulfilled, (_state, action) =>
      action.payload.map(adaptProject)
    );
  },
});

export const { setAll } = myWorkSlice.actions;

export const myWorkReducer: typeof myWorkSlice.reducer = myWorkSlice.reducer;
