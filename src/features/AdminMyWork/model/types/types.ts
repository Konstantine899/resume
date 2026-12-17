// AdminMyWork feature-local types (plan_projects_crud §4, §5).

import type { Project, ProjectFormData } from '@/entities/Project';

/** Root-state shape for this slice — selectors are typed against it. */
export interface MyWorkRootState {
  myWork: Project[];
}

/**
 * Update payload: form fields only. `id` travels in the URL and the backend
 * owns timestamps (E2 §4.2) — no client-stamped `updatedAt` anymore.
 */
export type ProjectUpdatePatch = Partial<ProjectFormData>;
