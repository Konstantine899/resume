// ============================================
// skillsSlice — Skills read model (E2 §4.3)
// ============================================
//
// Server-backed read model: the slice starts empty and is populated ONLY by
// the `getSkills` query success (DTO → domain via the entities adapter) or by
// `setAll`. There is no localStorage hydration, no seed fallback and no
// UI-driven CRUD reducer — writer paths go through RTK Query mutations and
// the subsequent tag invalidation refetch.
//
// `matchRejected` intentionally has NO handler: a failed refetch keeps the
// previously loaded skills instead of wiping them.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { adaptSkillCategories, type SkillCategoryData } from '@/entities/Skill';
import { apiSlice } from '@/shared/api';

const skillsSlice = createSlice({
  name: 'adminSkills',
  initialState: [] as SkillCategoryData[],
  reducers: {
    setAll(_state, action: PayloadAction<SkillCategoryData[]>) {
      return action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(apiSlice.endpoints.getSkills.matchFulfilled, (_state, action) =>
      adaptSkillCategories(action.payload)
    );
  },
});

export const { setAll } = skillsSlice.actions;

export const skillsReducer: typeof skillsSlice.reducer = skillsSlice.reducer;
