// AdminJobs (WorkHistory CRUD admin side) — Public API
// ============================================
//
// NOTE (FSD): only `pages` and this feature itself may import this API —
// `features → features` is banned, so `features/WorkHistory` (the vitrina)
// never touches it; the vitrina receives content as a prop from HomePage
// (Design C).
//
// The editor UI (JobForm / JobsList / FieldEditForm) is exported from
// here — and `storeReducers.ts` deep-imports `./model/slices/jobsSlice`
// precisely so this barrel (and the form/RHF code behind it) is
// instantiated only by the lazy `/admin/jobs` route (lesson
// resume-lazy-rhf-chunk).
//
// E2 §4.4: the slice is server-backed (read model populated by `getJobs`
// or `setAll`); the legacy localStorage persistence service and client-side
// CRUD helpers were removed with the RTK Query migration. `createJobsSeed`
// stays as a test/Storybook fixture only (never imported by the slice or
// production paths).

export { jobsReducer, setAll } from './model/slices/jobsSlice';
export { createJobsSeed } from './model/services/seed';
export { selectAllJobs, selectSortedJobs } from './model/selectors/selectors';
export type { JobsRootState } from './model/types/types';

// WU-5: the editor UI — consumed by the lazy /admin/jobs page only
// (resume-lazy-rhf-chunk: RHF must never reach the showcase bundle).
export { JobForm } from './ui/JobForm/JobForm';
export { JobsList } from './ui/JobsList/JobsList';
// job-field-edit WU-2: the field-scoped modal form + its shared config.
export { FieldEditForm } from './ui/FieldEditForm/FieldEditForm';
export { EDIT_FIELD_LABEL_KEYS } from './ui/JobForm/lib/fieldSchemas';
export type { EditField } from './ui/JobForm/lib/fieldSchemas';
