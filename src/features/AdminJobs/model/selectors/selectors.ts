// jobs selectors (E2 §4.4, Design C read path).

import { createSelector } from '@reduxjs/toolkit';
import { sortJobsByDate, type Job } from '@/entities/Job';
import type { JobsRootState } from '../types/types';

export const selectAllJobs = (state: JobsRootState): Job[] => state.adminJobs;

/** Vitrina read path (A1): HomePage wires this into `<WorkHistory content>`. */
export const selectSortedJobs = createSelector([selectAllJobs], (jobs) => sortJobsByDate(jobs));
