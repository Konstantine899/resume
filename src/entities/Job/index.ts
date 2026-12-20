// ============================================
// Job Entity - Public API
// ============================================

// Types
export type {
  EmploymentType,
  Job,
  JobFilters,
  JobItem,
  JobKey,
  JobLevel,
  JobWriteInput,
} from './model/types/types';

// Constants
export { EMPLOYMENT_TYPES, JOB_LEVELS, JOBS } from './model/constants/constants';

// Adapters (public DTO ↔ domain / admin write DTOs)
export {
  adaptJob,
  isSafeCompanyUrl,
  toJobCreateDto,
  toJobUpdateDto,
  toSafeCompanyUrl,
} from './lib/adapters';

// Utils
export {
  applyJobFilters,
  filterJobsByEmploymentType,
  filterJobsByLevel,
  formatJobPeriod,
  getAllJobs,
  getCurrentJob,
  getFeaturedJobs,
  searchJobs,
  sortJobsByDate,
} from './lib/utils';

// Zod schema (record validation — plan_workhistory_crud §6)
export { JobSchema } from './model/schemes/schema';
