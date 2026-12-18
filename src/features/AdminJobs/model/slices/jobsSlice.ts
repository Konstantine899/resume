// ============================================
// jobsSlice — WorkHistory read-model (E2 §4.4)
// ============================================
//
// Server-backed read model: the slice starts empty and is populated ONLY by
// the `getJobs` query success (DTO → domain via the entities adapter) or by
// `setAll`. There is no localStorage hydration, no seed fallback and no
// UI-driven CRUD reducer — writer paths go through RTK Query mutations and
// the subsequent tag invalidation refetch.
//
// `matchRejected` intentionally has NO handler: a failed refetch keeps the
// previously loaded jobs instead of wiping them.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { Job } from '@/entities/Job';
import { adaptJob } from '@/entities/Job';
import { apiSlice } from '@/shared/api';

const jobsSlice = createSlice({
  name: 'adminJobs',
  initialState: [] as Job[],
  reducers: {
    setAll(_state, action: PayloadAction<Job[]>) {
      return action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(apiSlice.endpoints.getJobs.matchFulfilled, (_state, action) =>
      action.payload.map(adaptJob)
    );
  },
});

export const { setAll } = jobsSlice.actions;

export const jobsReducer: typeof jobsSlice.reducer = jobsSlice.reducer;
