// ============================================
// Project Entity - Public API
// ============================================

export type { Project, ProjectCategory, ProjectFilters, ProjectStatus } from './model/types/types';

// Constants
export { PROJECT_CATEGORIES, PROJECT_STATUSES, PROJECTS } from './model/constants/constants';

// Zod schemas (admin form resolver + record validation)
export { ProjectFormDataSchema, ProjectSchema } from './model/schemes/schema';
export type { ProjectFormData } from './model/schemes/schema';

// Adapters (public DTO ↔ domain / admin write DTOs)
export {
  adaptProject,
  isSafeProjectLink,
  toProjectCreateDto,
  toProjectUpdateDto,
  toSafeProjectLink,
} from './lib/adapters';

// Utils
export {
  applyProjectFilters,
  filterProjectsByCategory,
  filterProjectsByStatus,
  getAllProjects,
  getFeaturedProjects,
  searchProjects,
} from './lib/utils';
